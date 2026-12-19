import assert from "node:assert/strict";
import fs from "node:fs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

if (!fs.existsSync(".next")) {
  console.error("Missing .next build output. Run `pnpm build` first.");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const legacy = require("../legacy_paths.json").paths;
const [legacyKey, legacyTarget] = Object.entries(legacy)[0];
const port = process.env.TEST_PORT || "5055";
const base = `http://127.0.0.1:${port}`;

const srv = spawn(process.execPath, ["scripts/start.mjs"], {
  env: { ...process.env, PORT: port, NODE_ENV: "production" },
  stdio: ["ignore", "pipe", "pipe"],
});

async function waitReady() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${base}/healthz`);
      if (r.ok) return;
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server on ${base} did not become ready in time`);
}

try {
  await waitReady();
  const checks = [];

  const health = await fetch(`${base}/healthz`);
  assert.equal(health.status, 200);
  checks.push("GET /healthz -> 200");

  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert(homeHtml.includes("Chishiki"));
  assert(!homeHtml.includes("liquid-surface"));
  checks.push("GET / -> 200");

  const css = await fetch(`${base}/static/css/style.css`);
  assert.equal(css.status, 200);
  const js = await fetch(`${base}/static/js/site.js`);
  assert.equal(js.status, 200);
  checks.push("GET /static/css/style.css & /static/js/site.js -> 200");

  const searchJson = await fetch(`${base}/api/search.json`);
  assert.equal(searchJson.status, 200);
  const entries = await searchJson.json();
  assert.equal(entries.length, 1348);
  checks.push(`GET /api/search.json -> 200 (${entries.length} entries)`);

  const searchOk = await fetch(`${base}/api/search?q=grammar&domain=all`);
  assert.equal(searchOk.status, 200);
  const searchData = await searchOk.json();
  assert(searchData.total > 0);
  checks.push(`GET /api/search?q=grammar -> 200 (${searchData.total} results)`);

  const searchBad = await fetch(`${base}/api/search?domain=invalid`);
  assert.equal(searchBad.status, 400);
  checks.push("GET /api/search?domain=invalid -> 400");

  const targetEncoded = legacyTarget
    .split("/")
    .map(encodeURIComponent)
    .join("/");
  const docRes = await fetch(`${base}/doc/${targetEncoded}`);
  assert.equal(docRes.status, 200);
  checks.push(`GET /doc/${legacyTarget} -> 200`);

  const prevRes = await fetch(`${base}/api/preview/${targetEncoded}`);
  assert.equal(prevRes.status, 200);
  const prevJson = await prevRes.json();
  assert(prevJson.title);
  checks.push(`GET /api/preview/${legacyTarget} -> 200`);

  const notFound = await fetch(`${base}/doc/definitely-missing-note-xyz`);
  assert.equal(notFound.status, 404);
  checks.push("GET /doc/definitely-missing-note-xyz -> 404");

  const legacyEncoded = legacyKey
    .split("/")
    .map(encodeURIComponent)
    .join("/");
  const redir = await fetch(`${base}/doc/${legacyEncoded}?a=1&a=2`, {
    redirect: "manual",
  });
  assert.equal(redir.status, 308);
  const loc = redir.headers.get("location") || "";
  assert(
    loc.includes("?a=1&a=2"),
    `Expected repeated query parameters preserved in ${loc}`,
  );
  checks.push(`GET legacy redirect -> 308 (${loc})`);

  console.log(`PASS (${checks.length} HTTP checks):\n  ` + checks.join("\n  "));
} finally {
  srv.kill("SIGTERM");
}
