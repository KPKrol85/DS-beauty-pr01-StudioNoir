import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { relative, resolve } from "node:path";
import { defineConfig } from "vite";
import { generatePolicyHeaders } from "./build/content-security-policy.js";
import { primaryNavigation } from "./build/primary-navigation.js";
import { sharedFooter } from "./build/shared-footer.js";
import { sharedHeader } from "./build/shared-header.js";
import { HOME_DOCUMENT, OFFLINE_DOCUMENT } from "./js/pwa-paths.js";

const root = import.meta.dirname;
// The service worker's navigation fallback resolves to these cached documents.
const FALLBACK_DOCUMENTS = [HOME_DOCUMENT, OFFLINE_DOCUMENT];

function rootPages() {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
    .map((entry) => entry.name);
}

function themeBootstrapText() {
  const script = readFileSync(resolve(root, "js/theme-bootstrap.js"), "utf8").trimEnd();
  if (!script.trim()) throw new Error("Empty theme bootstrap.");
  return `\n${script}\n    `;
}

function inlineThemeBootstrap() {
  const name = "studio-noir-theme-bootstrap";
  const pages = rootPages();
  const marker = "<!-- studio-noir:theme-bootstrap -->";

  return {
    name,
    transformIndexHtml: {
      order: "pre",
      handler(html, { filename }) {
        const page = relative(root, filename);
        if (!pages.includes(page)) return html;
        if (html.split(marker).length !== 2) {
          throw new Error(`[${name}] ${page}: expected exactly one ${marker}.`);
        }

        return html.replace(marker, () => `<script>${themeBootstrapText()}</script>`);
      },
    },
  };
}

function publicAssets(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const name = `${prefix}${entry.name}`;
    const path = resolve(directory, entry.name);
    // Manifest screenshots are fetched only by the browser's install UI, not by the site.
    if (name === "assets/screenshots") return [];
    if (entry.isDirectory()) return publicAssets(path, `${name}/`);
    // Netlify routing/header files are deployment metadata, not fetchable assets.
    if (entry.name.startsWith("_")) return [];
    return [[name, readFileSync(path)]];
  });
}

function precacheServiceWorker() {
  let declaredInputs = new Set();

  return {
    name: "studio-noir-precache",
    apply: "build",
    enforce: "post",
    buildStart({ input }) {
      declaredInputs = new Set(Object.values(input).map((path) => relative(root, resolve(root, path))));
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const worker = bundle["service-worker.js"];
        if (
          worker?.type !== "chunk" ||
          !worker.code.includes("__STUDIO_NOIR_PRECACHE__") ||
          !worker.code.includes("__STUDIO_NOIR_ON_DEMAND_IMAGES__") ||
          !worker.code.includes("__STUDIO_NOIR_CACHE_VERSION__")
        ) {
          this.error("Service worker precache placeholders are missing.");
        }

        const assets = new Map(publicAssets(resolve(root, "public")));
        const onDemandImages = new Set();
        for (const [name, output] of Object.entries(bundle)) {
          if (name === "service-worker.js") continue;
          assets.set(name, output.type === "chunk" ? output.code : output.source);
          // Editorial variants are cached when viewed, not all at worker installation.
          if (output.type === "asset" && output.originalFileNames.some((path) =>
            /^assets\/img\/(about|hero|team|work)\//.test(path.replaceAll("\\", "/"))
          )) onDemandImages.add(name);
        }

        const names = [...assets.keys()].sort();
        const precache = names.filter((name) => !onDemandImages.has(name)).map((name) => `/${name}`);

        // Report every broken page/fallback contract at once; one cause can break both.
        const problems = [
          ...rootPages()
            .filter((page) => !declaredInputs.has(page))
            .map((page) => `Root page ${page} is not declared in build.rolldownOptions.input.`),
          ...FALLBACK_DOCUMENTS.filter((path) => !precache.includes(path)).map(
            (path) => `Precache is missing ${path}, required by the service worker navigation fallback.`
          ),
        ];
        if (problems.length > 0) this.error(problems.join("\n"));

        // Emit hosting metadata after collecting assets. Cached responses retain their headers.
        const headers = generatePolicyHeaders(bundle, rootPages(), themeBootstrapText());
        this.emitFile({ type: "asset", fileName: "_headers", source: headers });
        const hash = createHash("sha256").update(worker.code).update("\0").update(headers);
        for (const name of names) {
          hash.update(name).update("\0").update(assets.get(name)).update("\0");
        }

        worker.code = worker.code
          .replaceAll("__STUDIO_NOIR_PRECACHE__", JSON.stringify(precache))
          .replaceAll("__STUDIO_NOIR_ON_DEMAND_IMAGES__", JSON.stringify(
            [...onDemandImages].sort().map((name) => `/${name}`)
          ))
          .replaceAll("__STUDIO_NOIR_CACHE_VERSION__", JSON.stringify(hash.digest("hex").slice(0, 16)));
      },
    },
  };
}

function socialImageUrls() {
  return {
    name: "studio-noir-social-image-urls",
    apply: "build",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        for (const [name, output] of Object.entries(bundle)) {
          if (!name.endsWith(".html") || output.type !== "asset") continue;
          const html = String(output.source);
          const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
          if (!canonical) continue;
          // Resolve the final emitted path, after Vite has replaced asset tokens.
          output.source = html.replace(/(<meta property="og:image" content=")([^"]+)(")/g,
            (_match, before, path, after) => `${before}${new URL(path, canonical).href}${after}`
          );
        }
      },
    },
  };
}

// Comments are blanked, not removed, so match offsets keep their line numbers.
function readStylesheets() {
  const directory = resolve(root, "css");
  return readdirSync(directory)
    .filter((name) => name.endsWith(".css"))
    .sort()
    .map((name) => ({
      file: `css/${name}`,
      css: readFileSync(resolve(directory, name), "utf8").replace(/\/\*[\s\S]*?\*\//g, (comment) =>
        comment.replace(/[^\n]/g, " ")
      ),
    }));
}

// Project-level name resolution only: a declaration in any selector scope defines
// a property, and a var() with a fallback may name an undefined one.
function cssCustomPropertyGuard() {
  return {
    name: "studio-noir-css-custom-properties",
    apply: "build",
    buildStart() {
      const stylesheets = readStylesheets();
      const defined = new Set(
        stylesheets.flatMap(({ css }) => [...css.matchAll(/(?<=^|[\s{;])(--[\w-]+)\s*:/g)].map((match) => match[1]))
      );

      const problems = stylesheets.flatMap(({ file, css }) =>
        [...css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)]
          .filter((match) => !defined.has(match[1]))
          .map((match) => {
            const line = css.slice(0, match.index).split("\n").length;
            return `${file}:${line} references undefined custom property ${match[1]} without a fallback.`;
          })
      );
      if (problems.length > 0) this.error(problems.join("\n"));
    },
  };
}

export default defineConfig({
  base: "/",
  appType: "mpa",
  // The shared renderers emit the navigation insertion points before primaryNavigation() runs.
  plugins: [
    inlineThemeBootstrap(),
    sharedHeader(root),
    sharedFooter(root),
    primaryNavigation(root),
    cssCustomPropertyGuard(),
    socialImageUrls(),
    precacheServiceWorker(),
  ],
  build: {
    outDir: "dist",
    // Keep images/fonts as cacheable files, including the gallery's lightbox sources.
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: {
        main: resolve(root, "index.html"),
        privacy: resolve(root, "privacy.html"),
        terms: resolve(root, "terms.html"),
        cookies: resolve(root, "cookies.html"),
        notFound: resolve(root, "404.html"),
        offline: resolve(root, "offline.html"),
        "service-worker": resolve(root, "service-worker.js"),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === "service-worker" ? "service-worker.js" : "assets/[name]-[hash].js",
      },
    },
  },
});
