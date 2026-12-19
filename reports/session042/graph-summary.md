# Graphify Code-Only AST Summary — Session 042

**Date:** 2026-12-19  
**Scope:** Code-only AST extraction (`app/`, `lib/`, `components/`, `scripts/` — 82 files). `knowledge/` (1,348 Markdown notes / 437k lines) was intentionally excluded to avoid an expensive LLM semantic pass.  
**Artifacts:** `graphify-out/graph.json`, `graphify-out/GRAPH_REPORT.md`, `graphify-out/graph.html` (gitignored via `.gitignore`).

## Graph Metrics
- **Files analyzed:** 82 code files (`app/`, `lib/`, `components/`, `scripts/`)
- **Nodes:** 601
- **Edges:** 1,115 (99% `EXTRACTED`, 1% `INFERRED`, 0% `AMBIGUOUS`)
- **Communities:** 30 (29 shown, 1 thin omitted)
- **Import cycles:** None detected
- **LLM token cost:** 0 input / 0 output (pure tree-sitter AST)

## God Nodes (Most Connected Core Abstractions)
1. `renderMarkdown()` (`lib/knowledge.ts`) — **78 edges** (highest betweenness centrality `0.186`; bridges the app and dozens of editorial/verification scripts)
2. `getDocs()` (`lib/knowledge.ts`) — **31 edges** (betweenness `0.032`; central data loader for routes, `Shell`, and verifiers)
3. `treeFor()` (`lib/catalog.ts`) — **11 edges**
4. `Shell()` (`components/shell.tsx`) — **11 edges**
5. `label()` (`lib/catalog.ts`) — **10 edges**
6. `Document()` (`app/doc/[...slug]/page.tsx`) — **9 edges**
7. `Home()` (`app/page.tsx`) — **9 edges**
8. `renderContents()` (`scripts/refresh-contents.ts`) — **9 edges**
9. `logical()` (`lib/catalog.ts`) — **8 edges**
10. `folderUrl()` (`lib/catalog.ts`) — **7 edges**

## Key Structural Observations
- **Clean dependency direction:** Zero circular imports across all 82 files.
- **Single-point coupling on `renderMarkdown()`:** Because 60+ historical editorial scripts import `renderMarkdown()` from `lib/knowledge.ts`, any signature change to `renderMarkdown()` has a wide blast radius across `scripts/`.
- **App core vs. script sprawl:** Community 0 (45 nodes) holds the entire Next.js app (`app/`, `components/`, `lib/`), while the remaining ~28 communities are mostly isolated historical session scripts (`scripts/editorial/session032..038`, `scripts/*-session029..030.ts`).
- **Notable inferred connections:** `scripts/refresh-contents.ts:renderContents()` indirectly depends on `lib/catalog.ts:label()` and `lib/catalog.ts:order()`.
