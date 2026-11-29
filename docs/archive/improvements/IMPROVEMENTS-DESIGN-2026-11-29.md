# Studio Noir — Design Improvements (Design V2)

**Project:** `KPKrol85/DS-beauty-pr01-StudioNoir` — KP_Code Digital Studio

**Analysis date:** 2026-11-15

**Completion date:** 2026-11-29

**Status:** COMPLETED — all seven Design V2 improvements implemented and verified.

**Scope:** Page-level pacing, photographic art direction, the light-theme edition, offer composition, Polish typesetting, the closing brand moment, and the 404 and offline pages, assessed after the first design cycle (`IMP-DESIGN-01` – `IMP-DESIGN-08`, archived in `IMPROVEMENTS-DESIGN-2026-10-11.md`).

## Original assessment

The 2026-11-15 review combined source inspection with Chromium rendering of `index.html`, `privacy.html`, `404.html`, and `offline.html` at 390×844, 900×1100, and 1440×900 in both themes. It found the first-cycle **Noir Editorial** identity coherent at section level: charcoal and ivory materials, a restrained gold accent, Playfair Display over Inter, hairline editorial rows, and a photography-led hero.

The principal limitation was page-level pacing and ownership of the identity:

- all nine sections after the hero opened with the same 40px header and 72px spacing, while background bands alternated mechanically;
- all ten photographs shared one shot type, imagery was concentrated mid-page, and the hero carried a baked-in "Noir" wordmark;
- the light theme inverted surfaces but inherited photography art-directed for the dark theme;
- the monogram, the only ownable mark, appeared only at logo size, and the closing sequence had no visual anchor;
- indices used three numeral treatments, and Polish single-letter words hung at line ends in display and caption text;
- the 404 and offline pages had no brand symbol and stayed dark under a light color-scheme preference.

## Direction and owner decisions

The review compared three evolutions within Noir Editorial — **A — Chaptered Noir**, **B — Darkroom**, and **C — Atelier Ledger** — and recommended A, with the role-based photography brief and a darkroom gallery band adopted from B and the Polish typesetting rules from C.

The following decisions are supported by the implemented work and the cycle's records:

- **Direction:** Chaptered Noir was approved and implemented within the existing palette, fonts, hero composition, and interaction contracts.
- **Chapters:** Services, gallery, and booking became chapters; location became a compact utility section.
- **Photography:** The owner approved an entirely new set of eleven AI-generated images (1 Campaign, 3 Team, 6 Work, 1 Studio) and a new hero without embedded lettering; `README.md` discloses all eleven as demonstration images.
- **Light edition:** A dark gallery band and ivory framing for the hero and stylist photographs were implemented.
- **Typesetting scope:** Single-letter binding was applied to headings, short copy, captions, and legal headings; long legal prose was excluded.

## Completed improvements

### IMP-DESIGN-V2-01 — Establish a chapter rhythm across the one-page sequence

- **Status:** COMPLETED — implemented and verified.
- **Result:** Services, gallery, and booking open as chapters with an accent rule, `--space-chapter` opening space, and a `--fs-chapter` title; location is a compact utility section. Services and pricing share one offer band, and location and the final CTA share one closing editorial band.
- **Verification:** `git diff --check`, `npm run build`, and the `test:nav` (65), `test:reveal` (2), `test:mobile-contact-bar` (14), `test:interactions` (18), and `test:manifest` (9) suites passed. Chromium review at 390, 900, and 1440px in both themes confirmed tiers, bands, heading order, and fragment targets, with no horizontal overflow at 320px, 320×256, or 640×400.
- **Impact:** High
- **Effort:** Medium

### IMP-DESIGN-V2-02 — Art-direct photography by role and widen the shot vocabulary

- **Status:** COMPLETED — implemented and verified.
- **Result:** Eleven approved AI-generated photographs in four roles (Campaign, Team, Work, Studio) replaced the previous set, with a Studio photograph added beneath the About values. Polish alt text, gallery captions, on-demand caching for `assets/img/about/`, and the affected PWA screenshots were updated.
- **Verification:** `npm run build`, `npm run test:interactions` (18/18), `npm run test:manifest` (9/9), and `git diff --check` passed; the build listed all 44 variants for on-demand caching, and a production preview confirmed offline loading of the Studio image and the new `og:image` on four pages. Chromium crop review at 390–1440px in both themes kept essential content within the planned safe zones, and the owner approved the final visual balance.
- **Impact:** High
- **Effort:** Large

### IMP-DESIGN-V2-03 — Make the light theme a deliberate photographic edition

- **Status:** COMPLETED — implemented and verified.
- **Result:** The light theme gained a dark editorial gallery band with scoped text, accent, and focus colors. Hero and stylist photographs received subtle ivory framing without changes to dimensions, crops, or the dark theme.
- **Verification:** `git diff --check`, `npm run build`, and `npm run test:theme-first-paint` (28/28) passed. Chromium checks at 390, 900, and 1440px confirmed layout, theme switching, and gallery contrast of 7.91–16.88:1.
- **Impact:** High
- **Effort:** Medium

### IMP-DESIGN-V2-04 — Compose the offer chapter in two registers

- **Status:** COMPLETED — implemented and verified.
- **Result:** Base services became a compact editorial menu with aligned names and prices and inline booking links shared with stylist cards. Signature packages gained stronger typography and prominent prices while preserving content and booking contracts.
- **Verification:** `git diff --check`, `npm run build`, `npm run test:interactions` (18/18), and `npm run test:mobile-contact-bar` (14/14) passed. Chromium checks in both themes confirmed 48px booking targets, correct preselection for all five services, no overflow at 320px, and a 43.3% reduction in services height at 390×844 (1320px to 748.34px).
- **Impact:** Medium
- **Effort:** Medium

### IMP-DESIGN-V2-05 — Typeset Polish editorial details: numerals and line breaks

- **Status:** COMPLETED — implemented and verified.
- **Result:** Indices in About, booking, and gallery share one Inter marker with tabular lining figures, prices use tabular lining figures, and the rating uses Playfair lining figures. Single-letter Polish words are bound with `&nbsp;` in headings, short copy, captions, testimonials, the footer note, and legal headings; legal prose, navigation labels, and JavaScript-managed booking text are unchanged.
- **Verification:** `git diff --check`, `npm run build`, `npm run test:nav` (65/65), and `npm run test:interactions` (18/18) passed, and the source diff is whitespace-only after normalization. A Chromium line-end scan at 320–1440px, 640×400, and 320×256 in both themes found no hanging single-letter word in scope and no overflow; index contrast is at least 5.10:1.
- **Impact:** Medium
- **Effort:** Small

### IMP-DESIGN-V2-06 — Develop the monogram into a restrained threshold device

- **Status:** COMPLETED — implemented and verified.
- **Result:** A decorative 72–104px monogram in `--color-line-accent` now leads the final CTA and closes the location–CTA band as one composition. The reusable `.brand-symbol--threshold` modifier carries its size and tone; header and footer marks are unchanged.
- **Verification:** `git diff --check`, `npm run build`, `npm run test:mobile-contact-bar` (14/14), `npm run test:nav` (65/65), and `npm run test:reveal` (2/2) passed. Chromium review at 390–1440px in both themes confirmed the composition, no overflow at 320×568, 320×256, or 640×400, and an `aria-hidden`, unfocusable mark that follows theme switching and emulated forced colors.
- **Impact:** Medium
- **Effort:** Small

### IMP-DESIGN-V2-07 — Bring the 404 and offline pages into the Noir system

- **Status:** COMPLETED — implemented and verified.
- **Result:** Both pages share a centered `.edge-state` composition with the threshold monogram and a Playfair Display wordmark above unchanged content and actions. Both load `/theme-bootstrap.js` with `meta theme-color` and keep a static dark fallback; no header, navigation, `js/main.js`, or new assets were added.
- **Verification:** `git diff --check`, `npm run build`, `npm run test:theme-first-paint` (28/28), and `npm run test:mobile-contact-bar` (14/14) passed, and a temporary Playwright probe against `npm run preview` passed 64/64 checks covering first-frame theme, small viewports, overflow, focus, semantics, and forced colors. With the service worker active and the context offline, an uncached URL rendered the styled `offline.html` from Cache Storage in both themes, and its action opened the cached home page.
- **Impact:** Low
- **Effort:** Small

## Verification and limitations

Each improvement was verified at implementation time with the build, the relevant automated suites, `git diff --check`, and Chromium review in both themes; results are recorded above. No technical checks were repeated for this editorial closure.

**Remaining limitations:**

- Verification was limited to Chromium with emulated viewports; Firefox, WebKit, physical devices, screen readers, and native high-contrast modes were not checked.
- Netlify HTTP 404 routing was not verified.
- Accessible names containing bound single-letter words are whitespace-equivalent but contain U+00A0.
- The cross-page integration review of all six pages in both themes, planned for cycle closure, is not documented.
- The 900px desktop navigation wrap observed during the review was classified as a UI concern outside this design cycle.

No production deployment or full cross-browser regression is claimed.

## Completion

- **Completed improvements:** 7 of 7 (`IMP-DESIGN-V2-01` – `IMP-DESIGN-V2-07`).
- **References:** [`README.md`](../../../README.md), [`docs/CHANGELOG.md`](../../CHANGELOG.md), and the first design cycle [`IMPROVEMENTS-DESIGN-2026-10-11.md`](IMPROVEMENTS-DESIGN-2026-10-11.md).

This archived report records historical design decisions and verified outcomes. Current repository files remain the technical source of truth.
