# Changelog

All significant changes to this project are documented in this file.

## Entry policy

A change is significant when a future maintainer or the project owner would reasonably need to know that one of the following changed:

- user-visible behavior, including meaningful UI, UX, or public content changes;
- accessibility behavior or accessibility contracts;
- build behavior, build guards, or npm scripts;
- test infrastructure or verification tooling;
- the dependency set;
- deployment or hosting workflow;
- PWA, service-worker, cache, or offline behavior;
- architecture, sources of truth, or important project maintenance contracts.

Judge by impact, not by file count: a visually small change is recorded when it changes user-visible or accessibility behavior, and editing a file is not by itself a reason for an entry.

Not recorded: improvement-report status updates and archiving, commit-only or tracking-document bookkeeping, temporary verification probes, minor wording corrections in internal documentation, and isolated cosmetic or implementation details, such as a single spacing or border correction, that do not change behavior, accessibility, or a shared component contract.

When an implementation task is defined, apply this policy and state `Changelog: yes` or `Changelog: no`. Add an entry only within an approved task marked `Changelog: yes`; this policy does not authorize changelog edits outside that scope.

## [Unreleased]

### Added

- Added a session-aware homepage banner that opens the browser's native PWA installation dialog on request.
- Added tables of contents and end-of-section return links to all three legal pages using accessible fragment navigation.
- Added PWA installation screenshots and shortcuts for services, gallery, and the booking demo.
- Added the Studio Noir site with home, legal, offline, and 404 pages, modular assets, and PWA support.
- Added service and stylist links with booking-demo preselection and a no-JavaScript fallback.

### Changed

- Replaced the gallery magnifier and shared navigation chevron with independently drawn SVG artwork.
- Clarified browser storage, PWA installation, and consent handling across the public legal documents.
- Identified Kamil Król, acting under the KP_Code Digital Studio brand, as the site operator and data controller in the legal documents.
- Aligned the header logo's accessible name with the visible brand name and tagline.
- Restricted indexing eligibility to the canonical homepage with `noindex` on legal, 404, and offline pages.
- Aligned legal document links and sharing metadata with extensionless canonical URLs.
- Aligned homepage navigation, return links, and PWA shortcuts with the canonical homepage URL.
- Kept booking demo guidance visible until the interactive controls are ready.
- Inlined the first-paint theme bootstrap on all pages to eliminate its render-blocking network request.
- Avoided forced layout during header initialization by measuring scroll position and section geometry after the browser's first layout.
- Hid booking demo controls until initialization while preserving the fallback message and contact links.
- Kept gallery images and captions accessible without JavaScript and exposed preview controls only when the lightbox was available.
- Kept header navigation available at all viewport widths and hid inactive menu and theme controls when JavaScript was unavailable.
- Kept the first navigation link and its focus indicator immediately visible when the mobile menu opens.
- Improved header booking link text contrast across interactive states in the light theme.
- Made keyboard focus indicators appear immediately during Tab and Shift+Tab navigation.
- Updated the official KP_Code Digital Studio contact address to `studio@kpcode.pl` and identified LH.pl as the email provider in the privacy policy.
- Hid the mobile contact bar and removed its clearance in landscape viewports up to 400 pixels high.
- Clarified booking calls to action and accessible names to identify the demo and the service or stylist each card selects.
- Replaced the PWA installation screenshot set with two dark-theme home page views for desktop and mobile.
- Rebuilt the gallery lightbox as a photographic viewer with a dominant image, an icon toolbar, native fullscreen with a CSS fallback, swipe navigation, and background isolation for assistive technologies.
- Composed the 404 and offline pages around the Studio Noir monogram and wordmark, rendering them in the visitor's stored or system theme from the first paint.
- Anchored the closing call to action with an enlarged, low-contrast Studio Noir monogram defined as a reusable decorative variant.
- Unified index, price, and rating numerals under a lining-figure policy and kept Polish single-letter words off line ends in display text, short copy, the footer, and legal headings.
- Reorganized the offer into a compact service menu with inline booking links and a distinct layout for signature packages.
- Refined the light theme with a dark gallery chapter and ivory mats around the hero and stylist photographs.
- Replaced the hero, stylist, and gallery photography with an art-directed AI-generated collection and added a Studio photograph to the About section, with updated Polish alt text and gallery captions.
- Introduced chapter, standard, and utility section tiers with narrative background bands across the home page.
- Replaced the placeholder favicon with Studio Noir browser, Apple touch, and PWA icons.
- Adjusted fragment scrolling and keyboard focus clearance below the sticky header.
- Reused browser-selected gallery images in the lightbox with thumbnail fallback and offline caching.
- Improved lightbox usability on short viewports with responsive sizing and internal scrolling.
- Improved mobile navigation with a scrollable menu, accessible animated toggle, and focus management.
- Updated canonical, Open Graph, legal, and SEO URLs to the production Netlify domain.
- Replaced SVG image placeholders with responsive AVIF/WebP photography and hero preloading.
- Introduced the Noir Editorial layout across the hero, About, services, stylists, gallery, and footer.
- Prioritized booking and phone actions in the mobile contact bar, preserving overlay and scroll clearance.
- Refined responsive typography and heading layouts.
- Replaced incomplete font subsets with self-hosted variable Playfair Display and Inter fonts.
- Updated page surfaces, control states, and light-theme contrast.
- Unified keyboard focus wrapping in mobile navigation and the gallery lightbox.
- Extended the lightbox with looping navigation, keyboard controls, captions, and focus restoration.
- Corrected active-section navigation state with `aria-current="location"` and observer fallback.
- Clarified booking-demo states, disabled actions, and fallback contact options.
- Hardened theme persistence against unavailable or invalid browser storage.
- Improved reveal behavior for tall sections, unavailable observers, and printing.
- Added the "Kontakt" navigation link to home and legal pages.
- Ensured mobile booking links close navigation and release its scroll and focus restrictions.
- Standardized Studio Noir branding across the site and metadata.
- Rebuilt responsive footers with navigation, legal, contact, and social sections.
- Added the Studio Noir monogram to shared headers and footers.
- Added accessible back-to-top navigation with focus restoration.
- Replaced the theme text toggle with an accessible sun/moon control.
- Updated social links with theme-aware icons and accessible external-link labels.
- Replaced fictional contact details with approved KP_Code contacts and attribution.
- Updated gallery editorial content while retaining AI-image disclosure in the README.
- Kept the home-header booking CTA inactive until visible.
- Applied KP_Code portfolio disclosures across site content, metadata, and legal pages.

### Fixed

- Raised the navigation breakpoint from 900px to 68.75em (1100px at the default text size) to prevent compressed or wrapped desktop header links.
- Restored the compact legal return chevron size by correcting the replacement artwork's horizontal geometry.
- Preserved delivery of images fetched from the network when the service worker cannot save them to cache.
- Prevented the mobile contact bar from clipping focused footer social links and their outlines.
- Kept captions and preview icons of keyboard-focused gallery cards clear of the mobile contact bar on short viewports.
- Removed reserved space for the mobile contact bar from pages without it.
- Prevented fullscreen transitions left over from a closed lightbox session from cancelling fullscreen in the next opening.

### Build and Tooling

- Updated Vite to 8.4.5 and related build dependencies to resolve reported vulnerabilities.
- Included the MIT notices for the bundled modulepreload polyfill in production builds.
- Enforced separate document and service worker CSPs with a build-generated theme script hash and policy-aware cache versioning.
- Configured baseline Netlify security headers to prevent framing and MIME sniffing and limit referrer disclosure and browser permissions.
- Configured Netlify to serve the PWA manifest with the `application/manifest+json` media type.
- Extended on-demand service-worker image caching to the Studio photograph variants.
- Added the Sharp-based `images:generate` script, which validates the approved photography masters and generates AVIF/WebP variants in a Git-ignored working directory.
- Migrated production builds to Vite with six HTML entry points and hashed assets.
- Moved the manifest, icons, SEO files, and Netlify redirects into `public/`.
- Centralized shared headers, footers, and primary navigation with build-time markup validation.
- Added `.gitattributes` and `.editorconfig` for repository formatting conventions.
- Generated service-worker cache versions and precache entries from build output; cached editorial images on demand.
- Added build guards for required HTML inputs, offline precache, and unresolved CSS variables.
- Configured Netlify hosting and service-worker headers; retained manual CLI deployments.
- Added Node.js 22 GitHub Actions CI with Chromium regression coverage.
- Added Playwright checks for navigation, interactions, mobile contact bar, reveal, theme first paint, the PWA manifest, and the PWA install banner.
- Introduced impact-based changelog policy and per-task `Changelog: yes` / `Changelog: no` decisions.
- Documented the completed-improvements archive workflow in the README.
- Consolidated coding-agent instructions in `AGENTS.md` and `CLAUDE.md`.
