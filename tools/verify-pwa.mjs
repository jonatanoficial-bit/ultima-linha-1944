import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file) => readFileSync(resolve(file), "utf8");
const manifest = JSON.parse(read("public/manifest.webmanifest"));
const icon = (size) => manifest.icons.find((entry) => entry.sizes === size && entry.type === "image/png");

assert.equal(manifest.display, "standalone", "PWA must launch without browser chrome");
assert.ok(manifest.start_url, "PWA must define a start URL");
assert.ok(manifest.scope, "PWA must define a scope");
for (const size of ["192x192", "512x512"]) {
  const entry = icon(size);
  assert.ok(entry, `manifest must provide a ${size} raster icon`);
  assert.ok(existsSync(resolve("public", entry.src.replace(/^\.\//, ""))), `${size} icon must exist`);
}
assert.match(read("index.html"), /rel="manifest"/, "document must link its manifest");
assert.match(read("public/sw.js"), /addEventListener\("fetch"/, "service worker must handle offline fetches");
console.log("PWA manifest, icons and offline worker verified.");
