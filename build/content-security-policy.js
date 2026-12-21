import { createHash } from "node:crypto";

const header = "Content-Security-Policy-Report-Only";
const workerPolicy = "default-src 'none'; script-src 'self'; connect-src 'self'";

// HTML tokenization converts CRLF and lone CR to LF before CSP hashes the script.
function normalizeLines(text) {
  return text.replace(/\r\n?/g, "\n");
}

export function generatePolicyHeaders(bundle, pages, bootstrap) {
  const expected = normalizeLines(bootstrap);
  const hashes = new Set();
  for (const page of pages) {
    const output = bundle[page];
    if (output?.type !== "asset") throw new Error(`Missing HTML output: ${page}`);
    const html = normalizeLines(Buffer.from(output.source).toString("utf8"));
    const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i)?.[0];
    // Skip HTML comments without rewriting comment-like text inside a script.
    const scripts = /<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
    const inline = [...html.matchAll(scripts)]
      .filter(([, attributes]) => attributes !== undefined && !/\ssrc\s*=/i.test(attributes));
    if (inline.length !== 1 || !head?.includes(inline[0][0])) {
      throw new Error(`${page}: expected exactly one matching inline theme bootstrap in <head>.`);
    }
    const [, attributes, text] = inline[0];
    if (attributes || !text.trim() || text !== expected) {
      throw new Error(`${page}: inline script differs from the synchronous theme bootstrap.`);
    }
    hashes.add(createHash("sha256").update(text).digest("base64"));
  }
  if (hashes.size !== 1) throw new Error("Expected one shared theme bootstrap hash.");
  const [hash] = hashes;
  const documentPolicy = [
    "default-src 'none'",
    `script-src 'self' 'sha256-${hash}'`,
    "style-src 'self'",
    "style-src-attr 'none'",
    "img-src 'self'",
    "font-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "connect-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");

  // Match arbitrary 404 URLs first, then override the worker's fetch policy.
  return `/*\n  ${header}: ${documentPolicy}\n/service-worker.js\n  ${header}: ${workerPolicy}\n`;
}
