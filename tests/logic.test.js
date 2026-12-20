"use strict";
/* Node tests for DocShield's pure logic. Run: node tests/logic.test.js */
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const {
  formatBytes, capBytesForKb, sanitizeSettings, normalizeRect, fitDimensions,
  fitWithinPixels, exportRect, extensionFor, fitToCap,
} = require("../app.js");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

let passed = 0;
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => { passed++; console.log("ok - " + name); });
}

(async () => {
  await check("formatBytes formats decimal B/KB/MB without 1000 KB artifacts", () => {
    assert.strictEqual(formatBytes(512), "512 B");
    assert.strictEqual(formatBytes(2000), "2.0 KB");
    assert.strictEqual(formatBytes(200000), "200 KB");
    assert.strictEqual(formatBytes(3500000), "3.5 MB");
    assert.strictEqual(formatBytes(999999), "1.0 MB");
    assert.strictEqual(formatBytes(-1), "—");
  });

  await check("capBytesForKb is exact decimal bytes and clamps", () => {
    assert.strictEqual(capBytesForKb(200), 200000); // also under a 1024-byte KB cap
    assert.ok(capBytesForKb(200) <= 200 * 1024);
    assert.strictEqual(capBytesForKb(1), 5000);
    assert.strictEqual(capBytesForKb(99999), 20000000);
    assert.strictEqual(capBytesForKb("junk"), 200000);
    assert.strictEqual(capBytesForKb(0), 200000);
  });

  await check("sanitizeSettings rejects tampered/corrupt persisted settings", () => {
    assert.deepStrictEqual(sanitizeSettings(null),
      { kb: 200, format: "image/jpeg", maxDim: 0 });
    assert.deepStrictEqual(
      sanitizeSettings({ kb: "50", format: "image/png", maxDim: "1200" }),
      { kb: 50, format: "image/png", maxDim: 1200 });
    assert.deepStrictEqual(
      sanitizeSettings({ kb: 1e9, format: "text/html", maxDim: 999 }),
      { kb: 20000, format: "image/jpeg", maxDim: 0 });
  });

  await check("fitWithinPixels caps huge photos to canvas-safe dimensions", () => {
    assert.deepStrictEqual(fitWithinPixels(4032, 3024, 16000000, 8192),
      { width: 4032, height: 3024, scale: 1, capped: false });
    const big = fitWithinPixels(8064, 6048, 16000000, 8192); // 48 MP
    assert.strictEqual(big.capped, true);
    assert.ok(big.width * big.height <= 16000000, "area capped");
    assert.ok(Math.abs(big.width / big.height - 8064 / 6048) < 0.01, "aspect kept");
    const wide = fitWithinPixels(20000, 100, 16000000, 8192);
    assert.ok(wide.width <= 8192, "side capped");
  });

  await check("exportRect expands to whole pixels so edges cannot leak", () => {
    // Fractional box at fractional scale: covered range must be integers
    // strictly containing the scaled box, clamped to the canvas.
    const r = exportRect({ x: 10.4, y: 20.6, w: 30.2, h: 9.1 }, 0.5, 0.5, 100, 100);
    assert.ok(Number.isInteger(r.x) && Number.isInteger(r.y));
    assert.ok(r.x <= 10.4 * 0.5 && r.y <= 20.6 * 0.5);
    assert.ok(r.x + r.w >= (10.4 + 30.2) * 0.5);
    assert.ok(r.y + r.h >= (20.6 + 9.1) * 0.5);
    assert.deepStrictEqual(exportRect({ x: 0, y: 0, w: 500, h: 500 }, 1, 1, 100, 80),
      { x: 0, y: 0, w: 100, h: 80 });
  });

  await check("normalizeRect handles any drag direction and rejects tiny boxes", () => {
    assert.deepStrictEqual(normalizeRect(100, 80, 20, 10), { x: 20, y: 10, w: 80, h: 70 });
    assert.strictEqual(normalizeRect(10, 10, 12, 40), null);
  });

  await check("fitDimensions respects longest-side limit", () => {
    assert.deepStrictEqual(fitDimensions(4000, 3000, 0), { width: 4000, height: 3000, scale: 1 });
    const fitted = fitDimensions(4000, 3000, 1200);
    assert.strictEqual(fitted.width, 1200);
    assert.strictEqual(fitted.height, 900);
    assert.deepStrictEqual(fitDimensions(800, 600, 1200), { width: 800, height: 600, scale: 1 });
  });

  await check("extensionFor maps mime types", () => {
    assert.strictEqual(extensionFor("image/jpeg"), "jpg");
    assert.strictEqual(extensionFor("image/webp"), "webp");
    assert.strictEqual(extensionFor("image/png"), "png");
  });

  // Fake encoder: size grows with quality^2 and scale^2, like a real photo.
  const fakePhoto = (baseBytes) => async ({ quality, scale }) => ({
    size: Math.round(baseBytes * Math.pow(quality == null ? 1 : quality, 2) * scale * scale),
  });

  await check("fitToCap keeps max quality when it already fits", async () => {
    const fit = await fitToCap(fakePhoto(100 * 1024), 200 * 1024);
    assert.strictEqual(fit.capMet, true);
    assert.strictEqual(fit.quality, 0.92);
    assert.strictEqual(fit.scale, 1);
    assert.strictEqual(fit.attempts, 1);
  });

  await check("fitToCap binary-searches quality under the cap at full size", async () => {
    const fit = await fitToCap(fakePhoto(2 * 1024 * 1024), 200 * 1024);
    assert.strictEqual(fit.capMet, true);
    assert.strictEqual(fit.scale, 1);
    assert.ok(fit.size <= 200 * 1024, "size under cap: " + fit.size);
    // Near-optimal: a slightly higher quality would break the cap.
    assert.ok(fit.quality > 0.28 && fit.quality < 0.34, "quality near optimum: " + fit.quality);
  });

  await check("fitToCap scales dimensions down when min quality is still too big", async () => {
    const fit = await fitToCap(fakePhoto(80 * 1024 * 1024), 50 * 1024);
    assert.strictEqual(fit.capMet, true);
    assert.ok(fit.scale < 1, "scaled down: " + fit.scale);
    assert.ok(fit.size <= 50 * 1024, "size under cap: " + fit.size);
  });

  await check("fitToCap (lossless/PNG) only shrinks dimensions", async () => {
    const seenQualities = [];
    const encode = async ({ quality, scale }) => {
      seenQualities.push(quality);
      return { size: Math.round(4 * 1024 * 1024 * scale * scale) };
    };
    const fit = await fitToCap(encode, 200 * 1024, { lossless: true });
    assert.strictEqual(fit.capMet, true);
    assert.strictEqual(fit.quality, null);
    assert.ok(seenQualities.every((q) => q === null));
    assert.ok(fit.size <= 200 * 1024);
  });

  await check("fitToCap reports capMet=false with the smallest result when impossible", async () => {
    // Encoder with a hard floor (e.g. huge noisy PNG): never under 1 MB.
    const encode = async ({ scale }) => ({ size: Math.round(1024 * 1024 + 500 * 1024 * scale) });
    const fit = await fitToCap(encode, 50 * 1024, { lossless: true });
    assert.strictEqual(fit.capMet, false);
    assert.ok(fit.size > 50 * 1024);
    assert.ok(fit.attempts <= 20, "terminates promptly: " + fit.attempts);
  });

  await check("fitToCap treats size exactly at the cap as met", async () => {
    const fit = await fitToCap(async () => ({ size: 200000 }), 200000);
    assert.strictEqual(fit.capMet, true);
    assert.strictEqual(fit.size, 200000);
  });

  await check("static: no external requests, no HTML injection sinks", () => {
    for (const f of ["index.html", "app.js", "styles.css", "sw.js"]) {
      const src = read(f);
      assert.ok(!/https?:\/\//.test(src), f + " references an external URL");
      assert.ok(!/innerHTML|outerHTML|document\.write|eval\(/.test(src),
        f + " has an injection sink");
    }
    assert.ok(read("index.html").includes("Content-Security-Policy"));
  });

  await check("static: relative paths only (GitHub Pages subpath safe)", () => {
    const html = read("index.html");
    assert.ok(!/(?:src|href)="\//.test(html), "absolute path in index.html");
    const manifest = JSON.parse(read("manifest.webmanifest"));
    assert.strictEqual(manifest.start_url, ".");
    assert.strictEqual(manifest.scope, ".");
    for (const icon of manifest.icons) {
      assert.ok(!icon.src.startsWith("/"), "absolute icon path");
      assert.ok(fs.existsSync(path.join(root, icon.src)), "missing " + icon.src);
    }
    const pngSizes = manifest.icons.filter((i) => i.type === "image/png")
      .map((i) => i.sizes);
    assert.ok(pngSizes.includes("192x192") && pngSizes.includes("512x512"),
      "installable PNG icons present");
    assert.ok(manifest.icons.some((i) => i.purpose === "maskable"));
  });

  await check("static: service worker shell files all exist and are staged", () => {
    const sw = read("sw.js");
    const shell = [...sw.matchAll(/"([\w.-]+\.(?:html|css|js|webmanifest|svg|png))"/g)]
      .map((m) => m[1]);
    assert.ok(shell.length >= 8);
    const workflow = read(".github/workflows/pages.yml");
    for (const f of shell) {
      assert.ok(fs.existsSync(path.join(root, f)), "SW caches missing " + f);
      assert.ok(workflow.includes(f), "workflow does not stage " + f);
    }
    assert.ok(workflow.includes("node tests/logic.test.js"), "CI runs tests");
    assert.ok(!workflow.includes("path: .\n"), "workflow must not publish repo root");
  });

  await check("static: accessibility hooks present", () => {
    const html = read("index.html");
    assert.ok(html.includes('aria-pressed='), "preset pressed state");
    assert.ok(/<canvas id="stage" tabindex="0"/.test(html), "keyboard-focusable stage");
    assert.ok(html.includes("<noscript>"), "noscript message");
    assert.ok(read("styles.css").includes("--focus:#b45309"),
      "focus outline meets 3:1 on white");
  });

  console.log("\n" + passed + " tests passed");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
