# Third-Party Notices

This file is an attribution index for third-party materials redistributed with Studio Noir and third-party names and marks used in the project. It does not replace, modify, or extend any upstream license; each listed material remains subject to its own applicable terms, and the referenced license text is authoritative.

Studio Noir itself is covered by the [KP_CODE Proprietary Project License](LICENSE.md). Section 8 of that license excludes third-party materials from its scope.

Development dependencies used only for building or testing are outside this index. It includes runtime code redistributed in the production bundle, including code injected by build tools.

**Zakres (PL):** Niniejszy plik jest indeksem atrybucji materiałów podmiotów trzecich dołączonych do projektu Studio Noir oraz wykorzystywanych nazw i znaków podmiotów trzecich. Nie zastępuje ani nie zmienia ich licencji, a [Własnościowa Licencja Projektu KP_CODE](LICENSE.md), zgodnie z sekcją 8, nie obejmuje tych materiałów. Indeks obejmuje kod dostarczany w produkcyjnym pakiecie JavaScript, w tym kod dołączany przez narzędzia budowania. Zależności używane wyłącznie do budowania lub testowania pozostają poza zakresem indeksu.

## Fonts

Both font families are self-hosted as variable WOFF2 files and declared in [`css/base.css`](css/base.css). Their source versions, redistribution details, and applicable licenses are documented below.

### Inter

- **File:** [`assets/fonts/inter-variable.woff2`](assets/fonts/inter-variable.woff2)
- **Version:** Inter 4.001
- **Upstream:** [github.com/rsms/inter — v4.1](https://github.com/rsms/inter/tree/v4.1/docs/font-files)
- **Distribution:** Unmodified `InterVariable.woff2` from the author's v4.1 release
- **Copyright:** Copyright (c) 2016 The Inter Project Authors
- **License:** SIL Open Font License, Version 1.1
- **License text:** [`public/font-licenses/inter-OFL.txt`](public/font-licenses/inter-OFL.txt)

### Playfair Display

- **File:** [`assets/fonts/playfair-display-variable.woff2`](assets/fonts/playfair-display-variable.woff2)
- **Version:** Playfair Display 1.203
- **Upstream:** [google/fonts — Playfair Display](https://github.com/google/fonts/tree/8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5/ofl/playfairdisplay)
- **Distribution:** Original TTF converted to WOFF2 without subsetting or changes to glyphs, metrics, or font names
- **Copyright:** Copyright 2017 The Playfair Display Project Authors, with Reserved Font Name "Playfair Display"
- **License:** SIL Open Font License, Version 1.1
- **License text:** [`public/font-licenses/playfair-display-OFL.txt`](public/font-licenses/playfair-display-OFL.txt)

The font license files are stored in `public/font-licenses/` and copied to `dist/font-licenses/` during the production build.

## Redistributed runtime code

### Modulepreload polyfill

[Vite 8.3.1](https://github.com/vitejs/vite/blob/v8.3.1/packages/vite/src/node/plugins/modulePreloadPolyfill.ts) delegates polyfill injection to the native plugin in [Rolldown 1.2.11](https://github.com/rolldown/rolldown/tree/v1.2.11/crates/rolldown_plugin_vite_module_preload_polyfill). The browser bundle (`dist/assets/main-*.js`) includes Rolldown's port of the [Vite browser implementation](https://github.com/vitejs/vite/blob/v7.0.0/packages/vite/src/node/plugins/modulePreloadPolyfill.ts), which was adapted from Guy Bedford's `es-module-shims`. The pinned [polyfill license notice](https://github.com/rolldown/rolldown/blob/v1.2.11/crates/rolldown_plugin_vite_module_preload_polyfill/README.md#polyfill-license) identifies Bedford's copyright. The full MIT text comes from the upstream license with the same copyright notice.

| Component | License and copyright | Notice |
|---|---|---|
| Rolldown implementation | [MIT](https://github.com/rolldown/rolldown/blob/v1.2.11/LICENSE), Copyright (c) 2024-present VoidZero Inc. & Contributors | [rolldown-modulepreload-MIT.txt](public/software-licenses/rolldown-modulepreload-MIT.txt) |
| Vite browser implementation | [MIT](https://github.com/vitejs/vite/blob/v7.0.0/LICENSE), Copyright (c) 2019-present, VoidZero Inc. and Vite contributors | [vite-modulepreload-MIT.txt](public/software-licenses/vite-modulepreload-MIT.txt) |
| Code derived from `es-module-shims` | [MIT](https://github.com/guybedford/es-module-shims/blob/1.0.0/LICENSE), Copyright (C) 2018-2021 Guy Bedford | [es-module-shims-modulepreload-MIT.txt](public/software-licenses/es-module-shims-modulepreload-MIT.txt) |

The build copies the notices from `public/software-licenses/` to `dist/software-licenses/`. The deployed paths are under `/software-licenses/`.

## Icons

### Gallery magnifier

- **File:** [`assets/icons/look.svg`](assets/icons/look.svg)
- **Source:** Exported from Figma using the Iconstack icon library
- **Implementation:** Decorative, `aria-hidden` magnifier-plus icon in the "Powiększ" preview label of the six home-page gallery items, applied as a CSS alpha mask in [`css/sections.css`](css/sections.css) and drawn in the theme's gold token
- **Unverified:** The original author, copyright holder, upstream license, and redistribution terms have not been verified, and this index does not establish any of them.

### Back-to-top chevron

- **File:** [`assets/icons/chevron-up.svg`](assets/icons/chevron-up.svg)
- **Source:** Exported from Figma using the Iconstack icon library
- **Implementation:** Decorative, `aria-hidden` upward chevron in the "Wróć na górę" button on the home and legal pages, applied as a CSS alpha mask in [`css/components.css`](css/components.css) and drawn in the theme's gold token
- **Unverified:** The original author, copyright holder, upstream license, and redistribution terms have not been verified, and this index does not establish any of them.

## Third-party names and marks

The Studio Noir footer contains Instagram, Facebook, GitHub, and X icons that link to the corresponding KP_Code profiles. They are rendered from the SVG files listed below, applied as CSS alpha masks in [`css/sections.css`](css/sections.css) and drawn in the footer text color.

These names and logos are trademarks of their respective owners and are used solely to identify the corresponding services. No affiliation, sponsorship, or endorsement is implied.

The upstream source and license of the SVG artwork have not been verified, and this index does not establish either.

- **Instagram:** [`assets/icons/instagram.svg`](assets/icons/instagram.svg) — name and visual identity associated with Meta Platforms
- **Facebook:** [`assets/icons/facebook.svg`](assets/icons/facebook.svg) — name and visual identity associated with Meta Platforms
- **GitHub:** [`assets/icons/github.svg`](assets/icons/github.svg) — name and visual identity associated with GitHub, Inc.
- **X:** [`assets/icons/X.svg`](assets/icons/X.svg) — name and visual identity associated with X Corp.; the X glyph is cut out of the circular background as a single shape so the mark remains legible as a mask
- **Implementation:** Decorative, `aria-hidden` icons inside labelled external links to the KP_Code profiles in the footer of the home and legal pages

The applicable trademark rights remain with their respective owners.
