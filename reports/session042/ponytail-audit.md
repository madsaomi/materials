# Ponytail Audit — materials (Chishiki Next.js Knowledge Base)

**Date:** 2026-12-19  
**Scope:** `app/`, `lib/`, `components/`, `scripts/`, `public/static/`, `package.json`, `next.config.ts`, `Dockerfile`.  
**Mode:** One-shot audit report. No application code or `knowledge/` notes were modified.

**What this repo does:** Chishiki is a local-first Next.js 16 + React 19 knowledge base that reads 1,348 UTF-8 Markdown notes from disk (`knowledge/`), renders them to HTML with heading anchors and Obsidian-style `.md` link rewriting, preserves 1,217 legacy URL redirects, and provides full-text search and link previews.  
**Assumed load:** Single user or small team running locally or on a single Node.js container (low-to-moderate concurrency, ~1–20 concurrent readers), with 1,348 notes (~437k lines) on disk.

---

## Must fix

1. **Known security vulnerability in installed Next.js 16.4.2** (`package.json:20`, `pnpm-lock.yaml`)
   - **What this is:** The app pins `next: ^16.0.0` and resolves `16.4.2` in `pnpm-lock.yaml`.
   - **Problem:** Running `pnpm build` stops with `SecurityFatalError: Your version of Next.js is affected by a known security vulnerability.`
   - **Fix:** Upgrade `next` to the latest patched 16.x release in `package.json` and `pnpm-lock.yaml`, then re-run `pnpm typecheck`, `pnpm verify`, and `pnpm build`.
   - **If we skip it:** Deployed instances (e.g., Railway) run with a publicly disclosed Next.js vulnerability.

2. **Unsanitized raw HTML enabled in Markdown renderer** (`lib/knowledge.ts:16-18`, `app/doc/[...slug]/page.tsx:130`)
   - **What this is:** `new MarkdownIt({ html: true, linkify: false })` renders Markdown into `doc.html`, which `Document()` injects via `dangerouslySetInnerHTML`.
   - **Problem:** Because `html: true` allows any raw HTML tag or event handler (`<script>`, `<img onerror=...>`, `<iframe>`), any pasted HTML snippet or untrusted note executes arbitrary JavaScript in the app's origin (XSS).
   - **Fix:** Strip disallowed tags/attributes (keep only safe inline/structural tags such as `<details>` and `<summary>` used for hidden answers) using the already-installed `cheerio` pass in `renderMarkdown()`.
   - **If we skip it:** Any malformed or third-party HTML in a note can run scripts in the reader's browser and access `localStorage`.

3. **Synchronous full-corpus disk scan blocks the event loop every 1.5 seconds** (`lib/knowledge.ts:95-172`)
   - **What this is:** `getDocs()` caches all 1,348 notes in memory for only `1500` ms, then synchronously calls `fs.readdirSync` and `fs.statSync` on every file in `knowledge/`.
   - **Problem:** On Windows or container filesystems, 1,348 synchronous `statSync` calls block the single Node.js event loop thread on every request after 1.5s, stalling concurrent requests and health checks.
   - **Fix:** In production (`process.env.NODE_ENV === "production"`), load once and cache indefinitely (notes are baked into the image/release), keeping the short TTL only in development.
   - **If we skip it:** Every burst of requests separated by >1.5s pays a synchronous full-tree `statSync` pause on the main thread.

4. **Silent `catch` in syntax highlighter drops entire code blocks** (`lib/knowledge.ts:19-31`)
   - **What this is:** The `markdown-it` `highlight(code, lang)` callback wraps `hljs.highlight()` in a `try/catch`.
   - **Problem:** If `hljs.highlight` throws on unexpected input, `catch { return ""; }` returns an empty string, silently hiding the code block from the rendered lesson.
   - **Fix:** Return the escaped fallback `'<div class="highlight"><pre><code class="hljs">' + md.utils.escapeHtml(code) + '</code></pre></div>'` inside `catch`.
   - **If we skip it:** A highlighter error turns a teaching code example into a blank box with no warning.

---

## Should fix

5. **Cold start parses every note's HTML twice and does an O(N × M) legacy-slug scan** (`lib/knowledge.ts:117-118`, `lib/knowledge.ts:160-162`)
   - **What this is:** Inside `getDocs()`, each note calls `load(html)` twice (`$` and `full`) and runs `Object.entries(legacy).filter(([, v]) => v === slug)` across all 1,217 legacy paths (~1.64 million comparisons across 1,348 notes).
   - **Problem:** Doubles cheerio DOM parsing work and wastes CPU on every cold start and `pnpm verify` run.
   - **Fix:** Extract `links` from `$` before calling `$("script,style,pre").remove()`, and build a `legacyByTarget: Map<string, string[]>` once at module load.
   - **If we skip it:** Cold starts and verification scripts stay noticeably slower than necessary.

6. **Folder tree is rebuilt twice on every `/` page request** (`app/page.tsx:15`, `components/shell.tsx:62`)
   - **What this is:** `Home()` calls `treeFor(getDocs())` to resolve the current folder, then renders `<Shell>`, which calls `treeFor(getDocs())` again to build the sidebar list.
   - **Problem:** Every home/folder page view iterates over all 1,348 notes and sorts every folder twice.
   - **Fix:** Cache the folder tree alongside `docs` in `lib/knowledge.ts` (invalidating only when `docs` changes), or pass `tree` into `Shell`.
   - **If we skip it:** Unnecessary per-request CPU work on the most-visited route.

7. **Top-level non-null DOM queries in `site.js` can break all client interactivity** (`public/static/js/site.js:17,27,28,35,36,129,192`)
   - **What this is:** `site.js` runs as a single IIFE and immediately calls `sidebar.inert = ...`, `menu.addEventListener(...)`, `overlay.addEventListener(...)`, `#search-close`, and `zenExit.addEventListener(...)` without null guards.
   - **Problem:** If a future page or error boundary renders without one of those elements, the uncaught `TypeError` aborts the IIFE and disables theme switching, search, reading history, and copy-code buttons.
   - **Fix:** Guard each feature block (`if (sidebar && menu && overlay) { ... }`, `if (dialog && input && results && status) { ... }`).
   - **If we skip it:** Any minor markup change in `Shell` silently kills all browser JavaScript.

8. **Four superseded theme layers and dead Flask/Pygments CSS remain in `style.css`** (`public/static/css/style.css:1-551`, `components/shell.tsx:71`)
   - **What this is:** `public/static/css/style.css` (73 KB, 633 lines) stacks four historical themes ("quiet glass", "Liquid atlas", "Editorial glass", "Spacious reader") plus 60+ lines of dead Pygments Monokai rules (`.highlight .k`, `.highlight .s`, etc. — Next.js uses `highlight.js` `.hljs-*` in `highlight.css`), all overridden at the bottom by `.quiet-library`.
   - **Problem:** Selectors like `.art-lens`, `.pebble-coral`, `.pebble-lilac`, `.art-orbit`, `.doc-emblem`, `.library-hero`, `.collection-card`, `.toc-panel`, and `.site-footer` have **0 hits** in `app/`, `components/`, and `public/static/js/site.js`. Meanwhile `components/shell.tsx:71` still applies `.liquid-surface`, whose `::before` references a missing SVG filter `url(#library-refraction)` (`style.css:319`).
   - **Fix:** Delete the unused theme layers, dead Pygments selectors, and unused `.liquid-surface` class, keeping only the active `.quiet-library` styles and responsive/print rules.
   - **If we skip it:** Every browser downloads ~40–50 KB of dead CSS, and future UI edits keep fighting cascade overrides from earlier themes.

9. **71 completed one-off editorial scripts (~1.68 MB) live in `scripts/` alongside 5 active tools** (`scripts/editorial/`, `scripts/*-session029/030.ts`)
   - **What this is:** `scripts/` contains 5 active maintenance scripts (`start.mjs`, `verify-next.ts`, `refresh-contents.ts`, `verify-contents.ts`, `check-unit-markers.ts`) mixed with 66+ historical one-off content-generation scripts (~1,678 KB).
   - **Problem:** `tsconfig.json` compiles all of them on every `pnpm typecheck`, and contributors cannot immediately tell which scripts are active vs. archived.
   - **Fix:** If historical scripts are no longer executed, archive or exclude them from default `tsc` scope (or move active scripts into `scripts/app/` and document the rest as historical).
   - **If we skip it:** Slower `typecheck` and ongoing clutter in `scripts/`.

10. **No automated HTTP route or redirect test in `pnpm verify`** (`scripts/verify-next.ts`, `app/api/`, `app/doc/[...slug]/page.tsx`)
    - **What this is:** `scripts/verify-next.ts` thoroughly checks `lib/knowledge.ts` and `lib/catalog.ts` in-process, but never exercises Next.js route handlers (`/api/search`, `/api/preview/[...slug]`, `/api/search.json`, `/healthz`) or the `308` legacy redirect with query parameters.
    - **Problem:** A regression in route parameter handling, status codes, or redirect query preservation passes `pnpm verify` unnoticed.
    - **Fix:** Add a small smoke-test script (or optional flag) that hits `/`, `/healthz`, `/api/search.json`, `/api/search?domain=bad` (400), `/api/preview/...`, unknown path (404), and one legacy slug with `?a=1&a=2` (308).
    - **If we skip it:** Route-layer regressions are only caught manually.

11. **Tracked root failure logs and unused `prettier` dependency** (`apply034b.txt`, `check034.txt`, `out034.txt`, `package.json:29`, `public/static/js/site.js:179-181`)
    - **What this is:** Three failed PowerShell output logs from Session 034 are committed to `main`; `prettier` is in `devDependencies` with no script or config; `site.js:179-181` scrolls a `.collection-tabs` element that no longer exists in TSX.
    - **Problem:** Clutters the repo root, adds an unused dev dependency, and leaves dead JS in `site.js`.
    - **Fix:** Remove the 3 tracked `.txt` logs (in a dedicated cleanup commit), remove `prettier` (or add a format script), and delete lines 179–181 of `site.js`.
    - **If we skip it:** Minor repo and bundle clutter remains.

---

## Nice to have

12. **Linear `docs.find()` on every `/doc/` and `/api/preview/` request** (`app/doc/[...slug]/page.tsx:14,21`, `app/api/preview/[...slug]/route.ts:8`)
    - **What this is:** Both `generateMetadata` and `Document` scan all 1,348 notes with `.find((d) => d.slug === slug)`.
    - **Problem:** Two O(N) scans per document page view instead of an O(1) lookup.
    - **Fix:** Export a `getDoc(slug)` helper backed by a `Map<string, Note>` built when `docs` refreshes.
    - **If we skip it:** Negligible at low traffic, easy 3-line cleanup.

13. **`related()` does repeated linear `.includes()` checks over link arrays** (`lib/knowledge.ts:246-247`)
    - **What this is:** For each of the 1,348 notes, `related()` calls `current.links.includes(doc.slug)` and `doc.links.includes(current.slug)`.
    - **Problem:** Small unnecessary work on every document page render.
    - **Fix:** Precompute `const outLinks = new Set(current.links)` before `.map()`.
    - **If we skip it:** Minor CPU overhead on document views.

---

- **Verdict:** Core application is compact, clean, and passes all verification checks (`1348` docs, `1217` legacy targets); fix **#1 (Next.js security upgrade)** and **#2 (HTML sanitization)** first, then **#3/#5/#8** for production readiness and CSS cleanup.
- **Lean:** ~350–450 dead CSS lines removable in `style.css`, 3 tracked root log files removable, 1 unused devDependency (`prettier`) removable.
- **Not checked:** Runtime load testing against a live server, Docker container execution (no Docker CLI), and the contents of the 66 historical one-off editorial scripts inside `scripts/editorial/`.
