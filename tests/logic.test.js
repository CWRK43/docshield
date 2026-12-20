"use strict";
/* Node tests for DocShield's pure logic. Run: node tests/logic.test.js */
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const {
  STRINGS, resolveLanguage, formatNumber, translate, formatDims,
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

  /* ---------- Bilingual (en/fa) coverage ---------- */

  await check("i18n: en and fa define exactly the same non-empty keys", () => {
    const enKeys = Object.keys(STRINGS.en).sort();
    const faKeys = Object.keys(STRINGS.fa).sort();
    assert.deepStrictEqual(faKeys, enKeys, "key sets differ between en and fa");
    assert.ok(enKeys.length >= 60, "dictionary suspiciously small: " + enKeys.length);
    for (const lang of ["en", "fa"]) {
      for (const key of enKeys) {
        assert.strictEqual(typeof STRINGS[lang][key], "string", lang + "." + key);
        assert.ok(STRINGS[lang][key].trim().length > 0, "empty " + lang + "." + key);
      }
    }
  });

  await check("i18n: placeholder params match between en and fa for every key", () => {
    const paramsOf = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(STRINGS.en)) {
      assert.deepStrictEqual(paramsOf(STRINGS.fa[key]), paramsOf(STRINGS.en[key]),
        "params differ for " + key);
    }
  });

  await check("i18n: Persian strings have no leftover English or Latin digits", () => {
    // Only DocShield, JPEG/WebP/PNG and KB may stay Latin in fa mode.
    for (const [key, value] of Object.entries(STRINGS.fa)) {
      const stripped = value
        .replace(/\{\w+\}/g, "")
        .replace(/DocShield|JPEG|WebP|PNG|KB/g, "");
      assert.ok(!/[A-Za-z]/.test(stripped),
        "Latin text left in fa." + key + ": " + value);
      assert.ok(!/[0-9]/.test(stripped),
        "Latin digit left in fa." + key + ": " + value);
    }
  });

  await check("i18n: every data-i18n key in index.html exists in both languages", () => {
    const html = read("index.html");
    const used = [...html.matchAll(/data-i18n(?:-aria|-placeholder)?="([A-Za-z0-9]+)"/g)]
      .map((m) => m[1]);
    assert.ok(used.length >= 40, "too few translated nodes: " + used.length);
    for (const key of used) {
      assert.ok(key in STRINGS.en, "index.html uses missing en key " + key);
      assert.ok(key in STRINGS.fa, "index.html uses missing fa key " + key);
    }
    // Language switcher is present and labelled in both scripts.
    assert.ok(html.includes('data-lang="en"') && html.includes('data-lang="fa"'),
      "language switcher buttons present");
    assert.ok(html.includes(">EN<") && html.includes(">فارسی<"),
      "language switcher labels EN/فارسی");
  });

  await check("i18n: every dynamic key referenced in app.js exists; no orphan strings", () => {
    const app = read("app.js");
    const html = read("index.html");
    // Literal first arguments of t()/setStatus()/i18nError() must resolve.
    const direct = [...app.matchAll(/\b(?:t|setStatus|i18nError)\("([A-Za-z]+)"/g)]
      .map((m) => m[1]);
    assert.ok(direct.length >= 20, "dynamic string call sites found: " + direct.length);
    for (const key of direct) {
      assert.ok(key in STRINGS.en && key in STRINGS.fa, "missing dynamic key " + key);
    }
    // Any other camelCase string literal must be a known key, an element id,
    // or an allowlisted platform name — catches typo'd ternary keys like
    // cond ? "boxCountOne" : "boxCountOthre".
    const ids = new Set([...html.matchAll(/ id="([A-Za-z]+)"/g)].map((m) => m[1]));
    const allow = new Set([...ids, "serviceWorker"]);
    const camelLiterals = [...app.matchAll(/"([a-z]+(?:[A-Z][a-z]+)+)"/g)].map((m) => m[1]);
    for (const literal of camelLiterals) {
      assert.ok(literal in STRINGS.en || allow.has(literal),
        "unresolved camelCase literal in app.js: " + literal);
    }
    // Reverse coverage: no translation key is dead weight.
    const referenced = new Set([
      ...[...html.matchAll(/data-i18n(?:-aria|-placeholder)?="([A-Za-z0-9]+)"/g)].map((m) => m[1]),
      ...camelLiterals,
      ...direct,
      // Keys reached through data-driven lookups rather than literals:
      "docTitle", "metaDescription", "installedHint",
      "unitByte", "unitKb", "unitMb", "unitGb", "pxUnit",
    ]);
    for (const key of Object.keys(STRINGS.en)) {
      assert.ok(referenced.has(key), "orphan translation key: " + key);
    }
  });

  await check("i18n: resolveLanguage — stored choice wins, fa browser -> fa, else en", () => {
    assert.strictEqual(resolveLanguage("fa", "en-US"), "fa");
    assert.strictEqual(resolveLanguage("en", "fa-IR"), "en");
    assert.strictEqual(resolveLanguage(null, "fa-IR"), "fa");
    assert.strictEqual(resolveLanguage(null, "fa"), "fa");
    assert.strictEqual(resolveLanguage(undefined, "FA-ir"), "fa");
    assert.strictEqual(resolveLanguage(null, "en-US"), "en");
    assert.strictEqual(resolveLanguage(null, "de-DE"), "en");
    assert.strictEqual(resolveLanguage("junk", "fa-IR"), "fa");
    assert.strictEqual(resolveLanguage("junk", null), "en");
    assert.strictEqual(resolveLanguage(null, ""), "en");
    assert.strictEqual(resolveLanguage(null, "fan"), "en"); // not a fa prefix tag
  });

  await check("i18n: Persian numbers, sizes and dimensions; English unchanged", () => {
    assert.strictEqual(formatNumber(200000, "fa"), "۲۰۰٬۰۰۰");
    assert.strictEqual(formatNumber(200000, "en"), "200,000");
    assert.strictEqual(formatBytes(512, "fa"), "۵۱۲ بایت");
    assert.strictEqual(formatBytes(2000, "fa"), "۲٫۰ KB");
    assert.strictEqual(formatBytes(200000, "fa"), "۲۰۰ KB");
    assert.strictEqual(formatBytes(3500000, "fa"), "۳٫۵ مگابایت");
    assert.strictEqual(formatBytes(200000, "en"), "200 KB");
    assert.strictEqual(formatBytes(512), "512 B"); // default stays English
    assert.strictEqual(formatDims(4000, 3000, "fa", true), "۴٬۰۰۰ × ۳٬۰۰۰ پیکسل");
    assert.strictEqual(formatDims(4000, 3000, "en", true), "4,000 × 3,000 px");
    assert.strictEqual(formatDims(4000, 3000, "en"), "4,000 × 3,000");
  });

  await check("i18n: translate interpolates with localized digits and falls back", () => {
    assert.strictEqual(translate("fa", "boxAdded", { count: 3 }),
      "کادر ۳ اضافه شد. در پروندهٔ دانلودی کاملاً سیاه خواهد بود.");
    assert.strictEqual(translate("en", "boxCountOther", { count: 0 }), "0 boxes");
    assert.strictEqual(translate("fa", "qualityValue", { quality: 85 }), "۸۵٪");
    assert.ok(translate("fa", "capMetText", { kb: 200, bytes: 200000 })
      .includes("۲۰۰٬۰۰۰"));
    assert.strictEqual(translate("xx", "boxCancelled"), "Box cancelled.");
    assert.strictEqual(translate("fa", "noSuchKey"), "noSuchKey");
  });

  await check("i18n: language stored under its own key; settings key untouched", () => {
    const app = read("app.js");
    assert.ok(app.includes('localStorage.setItem("docshield-language"'),
      "explicit choice persisted under dedicated key");
    assert.ok(app.includes('localStorage.getItem("docshield-language")'),
      "stored choice read back");
    assert.ok(app.includes('"docshield-settings"'),
      "pre-existing settings key still used for size/format");
    // applyLanguage must not write the settings key or invalidate results.
    const body = app.slice(app.indexOf("function applyLanguage"),
      app.indexOf("langBtns.forEach((btn) => {\n    btn.addEventListener"));
    assert.ok(!body.includes("docshield-settings"), "language switch rewrites settings");
    assert.ok(!body.includes("invalidateResult"), "language switch discards result");
    assert.ok(body.includes('document.documentElement.dir'),
      "dir switches with language");
  });

  await check("i18n: inline pre-paint script matches its CSP hash and rule", () => {
    const crypto = require("node:crypto");
    const html = read("index.html");
    const inline = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(inline, "inline pre-paint script present");
    const hash = crypto.createHash("sha256").update(inline[1], "utf8").digest("base64");
    assert.ok(html.includes("'sha256-" + hash + "'"),
      "CSP hash does not match inline script (update the meta tag)");
    assert.ok(inline[1].includes('"docshield-language"'),
      "pre-paint script reads the same storage key as app.js");
    assert.ok(inline[1].includes("navigator.language"),
      "pre-paint script detects browser language");
  });

  await check("i18n: RTL styling hooks and cache bump for the bilingual build", () => {
    const css = read("styles.css");
    assert.ok(css.includes('html[lang="fa"]'), "Persian font stack scoped to fa");
    assert.ok(/Tahoma/.test(css), "Persian-capable system font present");
    assert.ok(/#stage\{[^}]*direction:ltr/.test(css),
      "canvas coordinate space pinned LTR so RTL cannot mirror redaction");
    const version = read("sw.js").match(/docshield-v(\d+)/);
    assert.ok(version && Number(version[1]) >= 3,
      "service worker cache bumped past v2 so users get the bilingual build");
    assert.ok(read("README.md").includes("README.fa.md"),
      "English README links the Persian README");
    assert.ok(fs.existsSync(path.join(root, "README.fa.md")),
      "Persian README exists");
  });

  console.log("\n" + passed + " tests passed");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
