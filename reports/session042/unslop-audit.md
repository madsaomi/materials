# Unslop UI Audit — Chishiki (Session 042)

**Date:** 2026-12-19  
**Mode:** Audit and direction proposal only. **No CSS, JSX, or JS changes were made.** All `localStorage` keys (`theme`, `catalogView`, `docFont`, `chishikiReadingHistory`) and offline local assets remain untouched.  
**Files inspected:** `components/shell.tsx`, `app/layout.tsx`, `app/page.tsx`, `app/doc/[...slug]/page.tsx`, `app/not-found.tsx`, `public/static/css/style.css`, `public/static/css/highlight.css`, `public/static/js/site.js`.

---

## Overall Assessment: Light Slop (Polish Mode)

The latest `.quiet-library` layer already moved Chishiki in a strong direction: muted sage-neutral paper palette (`#efefed` / `#1e211f`), calm `#505e54` accent, system fonts, no emoji labels, no hype copy, no `animate-pulse` or `transition-all`.  
Because the foundation is already restrained, this is **Light slop**: keep the palette, typography, layout, and offline design, and fix only the specific craft tells and leftover theme artifacts listed below.

---

## Direction (5 Lines)

- **Product:** Personal offline-first study library (`Chishiki`) for 1,348 language, programming, and memory notes.
- **Character:** Calm, studious, archival.
- **World:** Uncoated notebook paper, graphite ink, and muted moss bookmarks.
- **Moments:** The reading sheet typography (balanced Cyrillic/CJK hierarchy, clean tables, legible code blocks) and the reading progress / resume shelf.
- **Signature:** The quiet `知` seal mark paired with a hairline moss indicator for active reading state (reading progress line, active TOC item, keyboard keycaps).

---

## Signs Found (Audit List)

### Surfaces and color
1. **Glass cards with white inner highlight & heavy backdrop blur on primary surfaces** (`public/static/css/style.css:53,553,558`): `.glass` applies `backdrop-filter: blur(24px) saturate(1.2)` and `--shadow: inset 0 1px 0 rgba(255,255,255,.5)` even on `.quiet-library .document`. Since `.quiet-library` disables the background ornament (`body::before`/`::after`), heavy glass blur adds GPU cost and a synthetic sheen with nothing behind it to refract.
2. **Leftover `.liquid-surface` gloss overlay on the sidebar** (`components/shell.tsx:71`, `public/static/css/style.css:318-321`): `<aside className="sidebar glass liquid-surface">` still carries `.liquid-surface::after` (diagonal white sheen gradient + double inset highlight) and references a missing SVG filter `url(#library-refraction)`.
3. **Purple/lavender remnants leaking from the old "Liquid atlas" theme into the sage-paper theme** (`public/static/css/style.css:368,379,392,491`):
   - `.search-result mark` uses purple `rgba(173, 135, 231, .3)` (`style.css:368`).
   - `.resume-banner` uses purple `rgba(155, 125, 195, .1)` (`style.css:379`).
   - `.note-preview` uses purple shadow `rgba(40, 25, 65, .2)` (`style.css:392`).
   - `.contents-dialog::backdrop` uses purple `rgba(30, 22, 45, .2)` (`style.css:491`).
4. **Code block theme mismatch between `style.css` and `highlight.css`** (`public/static/css/style.css:496,567`, `public/static/css/highlight.css:12-15`): `.quiet-library .prose pre` sets a light translucent background (`var(--glass)`), while `highlight.css` forces `.hljs { background: #272822; color: #ddd }` (dark Monokai), creating a jarring dark box inside the light paper surface.

### Type
5. **Uppercase labels with wide letter-spacing** (`components/shell.tsx:97`, `public/static/css/style.css:77,89,395`, `public/static/js/site.js:245`, `app/doc/[...slug]/page.tsx:139`):
   - `КОЛЛЕКЦИИ` (`9px`, `letter-spacing: 1.7px`) → `Коллекции` at `12px`, normal tracking.
   - `ПРЕДПРОСМОТР` (`9px`, `letter-spacing: .12em`) → `Предпросмотр` at `12px`, normal tracking.
   - `ПРОДОЛЖИТЬ ТЕМУ` (`app/doc/[...slug]/page.tsx:139`, hidden via CSS in `.quiet-library` but still present in DOM).
6. **Sub-11px micro-text across chrome and metadata** (`public/static/css/style.css:67,69,75,77,190,191,541,565`): Multiple UI labels sit at `9px–10px` (brand subtitle, search shortcuts, nav counts, document metadata, search result paths, footer path). Raising floor to `11px–12px` improves Cyrillic and CJK readability.
7. **Negative letter-spacing on small/medium text** (`public/static/css/style.css:324,517,532`): `.brand` (`-1px`), `.quiet-brand` (`-.5px` at 17px), `.row-main h3` (`-.2px` at 17px). Keep negative tracking only for display headings (`>= 28px`).

### Spacing & Radius
8. **Off-grid arbitrary spacing and radii** (`public/static/css/style.css:64,65,71,77,521,530,537,582`): Many values sit off the 4px grid (`padding: 25px 14px 12px`, `padding: 23px 26px`, `margin: 42px 0 26px`, `gap: 15px`, `border-radius: 23px / 25px / 19px`). Normalizing to 4px steps (`8, 12, 16, 20, 24`) and nested radii (`8px` controls, `12px–16px` cards/panels) will tighten alignment.
9. **Full pill buttons mixed with rectangular controls** (`public/static/css/style.css:59,184,192`): `.pill-button` (`border-radius: 30px`) and `#toast` (`30px`) contrast with the `10px–11px` search button and view-switch controls. Using `8px–10px` radius on action buttons keeps controls visually unified.

### Components & Copy
10. **Decorative status dot on non-live tagline** (`components/shell.tsx:112-114`, `public/static/css/style.css:79,326`): `<i className="status-dot" /> Место для ваших мыслей` puts a colored live-indicator dot next to a static slogan. Remove the dot (or replace with a quiet note count).
11. **Trailing periods on short UI subtitles/descriptions** (`app/page.tsx:49-50`, `app/not-found.tsx:7`): Short single-line prompts like `"Выберите раздел, затем уровень и материалы."` can stay clean without decorative clutter; keep copy direct.

---

*Audit based on `unslop` by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0.*
