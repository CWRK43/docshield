"use strict";
/* DocShield — 100% on-device redaction + metadata strip + precise size cap.
   Bilingual UI (English/Persian, RTL for Persian).
   Pure helpers are exported for Node tests; DOM code only runs in a browser. */

/* ---------------- Pure logic (testable) ---------------- */

/* ---------------- Bilingual UI strings (en/fa) ----------------
   Every user-visible string lives here so tests can prove both languages
   cover exactly the same keys. Persian strings deliberately avoid Latin
   words except DocShield, JPEG/WebP/PNG and KB; numbers in Persian text
   use Persian digits, and dynamic numbers are localized by translate(). */
const STRINGS = {
  en: {
    docTitle: "DocShield — Redact, strip metadata, fit under a size cap",
    metaDescription: "DocShield redacts sensitive areas of a document photo, strips metadata, and compresses it under a size cap — 100% on your device.",
    skipToTool: "Skip to tool",
    tagline: "Redact. Strip metadata. Fit under a size cap.",
    installApp: "Install app",
    languageLabel: "Language",
    step1Title: "Add a document photo",
    dropTitle: "Drop an image here",
    dropHint: "or tap to choose from your device. Nothing is uploaded — everything happens on this device.",
    chooseImage: "Choose image",
    dropzoneLabel: "Choose an image, or drop an image here",
    fileInputLabel: "Choose an image file",
    factFile: "File",
    factOriginalSize: "Original size",
    factDimensions: "Dimensions",
    metadataLabel: "Metadata:",
    metadataNote: "the export is re-encoded from canvas pixels, so EXIF, GPS location, camera model, and timestamps from the original file are not carried over.",
    step2Title: "Cover what must not be seen",
    coverHint: "Drag a rectangle over each sensitive area. Boxes are baked into the exported pixels as solid black — they cannot be peeled off or undone in the downloaded file. Check every corner before you share. Keyboard: focus the document, move with the arrow keys (Shift for bigger steps), press Enter for each corner.",
    stageEmpty: "Your document will appear here.",
    stageLabel: "Document preview. Drag to draw a black redaction box, or use arrow keys and Enter to place a box by keyboard.",
    undoBox: "Undo last box",
    clearBoxes: "Clear boxes",
    boxCountLabel: "Number of redaction boxes",
    boxCountOne: "{count} box",
    boxCountOther: "{count} boxes",
    step3Title: "Fit under a size cap",
    targetSizeLegend: "Target maximum size",
    presetGroupLabel: "Size presets",
    presetLabel: "{kb} KB",
    kbNote: "1 KB = 1,000 bytes here, so the result also fits portals that count 1 KB as 1,024 bytes. The exact byte count is shown with the result.",
    customKbLabel: "Or set your own cap (KB)",
    formatLabel: "Output format",
    formatJpeg: "JPEG — smallest, best for photos",
    formatWebp: "WebP — small, modern browsers",
    formatPng: "PNG — lossless, cap may be unreachable",
    maxDimLabel: "Resize: longest side at most",
    maxDimNoLimit: "No limit",
    dimOption: "{n} px",
    pngNote: "PNG is lossless, so quality cannot be lowered. DocShield can only shrink the dimensions, and the cap may still be unreachable.",
    processBtn: "Redact & compress",
    downloadBtn: "Download result",
    factBefore: "Before",
    factAfter: "After",
    factFinalDims: "Final dimensions",
    factQuality: "Quality used",
    factCap: "Size cap",
    privacyTitle: "Private by design",
    privacy1: "100% on-device: no uploads, no accounts, no tracking, no external requests.",
    privacy2: "Your image is never stored. Only your language and size/format settings may be remembered locally.",
    privacy3: "Works offline after the first load. Install it for one-tap access.",
    installHint: "To install: open your browser menu and choose “Install app” / “Add to Home screen”.",
    installedHint: "DocShield is installed — it works fully offline.",
    footerText: "DocShield — check your redactions carefully before sharing. Visual redaction only hides what you cover.",
    pxUnit: "px",
    unitByte: "B",
    unitKb: "KB",
    unitMb: "MB",
    unitGb: "GB",
    notImage: "That file is not an image. DocShield works on document photos and screenshots.",
    imageLoaded: "Image loaded. Drag over each sensitive area to cover it.",
    imageLoadedFirstOf: "Image loaded. Drag over each sensitive area to cover it. Only the first of {total} files was loaded.",
    couldNotRead: "Could not read that image. Try a JPEG, PNG, or WebP photo.",
    cappedNote: "(working copy capped to {dims} so this device can process it reliably)",
    boxAdded: "Box {count} added. It will be solid black in the download.",
    boxTooSmallDrag: "That box was too small and was not added. Drag a larger rectangle.",
    boxTooSmall: "That box was too small and was not added.",
    firstCorner: "First corner set. Move with the arrow keys, then press Enter again.",
    boxCancelled: "Box cancelled.",
    boxesRemainingOne: "{count} box remaining.",
    boxesRemainingOther: "{count} boxes remaining.",
    allBoxesCleared: "All boxes cleared.",
    compressing: "Compressing on your device…",
    settingsDiscarded: "Settings changed while compressing, so that result was discarded. Press “Redact & compress” again.",
    resAfterText: "{size} ({bytes} bytes)",
    losslessPng: "Lossless (PNG)",
    qualityValue: "{quality}%",
    capMetText: "Met — at or under {kb} KB ({bytes} bytes) ✓",
    capNotMetText: "Not met — smallest possible was {size}. Try JPEG/WebP, a larger cap, or a smaller max dimension.",
    doneCapMet: "Done: {size}, under your {kb} KB cap. Metadata stripped. Ready to download.",
    doneCapNotMet: "Done, but the cap could not be met with these settings. See the summary below.",
    encodeFailed: "Encoding failed for {format}",
    encodeUnsupported: "This browser cannot encode {format}. Try JPEG instead.",
    compressFailed: "Something went wrong while compressing.",
  },
  fa: {
    docTitle: "DocShield — پوشاندن، حذف فراداده و جا شدن زیر سقف حجم",
    metaDescription: "DocShield بخش‌های حساس عکس سند را می‌پوشاند، فراداده را حذف می‌کند و آن را زیر سقف حجم فشرده می‌کند — ۱۰۰٪ روی دستگاه شما.",
    skipToTool: "رفتن به ابزار",
    tagline: "بپوشانید. فراداده را حذف کنید. زیر سقف حجم جا شوید.",
    installApp: "نصب برنامه",
    languageLabel: "زبان",
    step1Title: "عکس سند را اضافه کنید",
    dropTitle: "تصویر را اینجا رها کنید",
    dropHint: "یا برای انتخاب از دستگاهتان ضربه بزنید. هیچ چیزی بارگذاری نمی‌شود — همه‌چیز روی همین دستگاه انجام می‌شود.",
    chooseImage: "انتخاب تصویر",
    dropzoneLabel: "انتخاب تصویر، یا رها کردن تصویر در اینجا",
    fileInputLabel: "انتخاب پروندهٔ تصویر",
    factFile: "پرونده",
    factOriginalSize: "حجم اصلی",
    factDimensions: "ابعاد",
    metadataLabel: "فراداده:",
    metadataNote: "خروجی از پیکسل‌های بوم دوباره ساخته می‌شود، پس اطلاعات پنهان عکس، مکان جغرافیایی، مدل دوربین و زمان ثبت فایل اصلی منتقل نمی‌شوند.",
    step2Title: "آنچه نباید دیده شود را بپوشانید",
    coverHint: "روی هر بخش حساس یک مستطیل بکشید. کادرها به‌صورت سیاهِ کامل در پیکسل‌های خروجی ثبت می‌شوند — در پروندهٔ دانلودی نمی‌توان آن‌ها را جدا کرد یا برگرداند. پیش از اشتراک‌گذاری هر گوشه را بررسی کنید. صفحه‌کلید: روی سند تمرکز کنید، با کلیدهای جهت‌نما حرکت کنید (شیفت برای گام‌های بزرگ‌تر) و برای هر گوشه اینتر را بزنید.",
    stageEmpty: "سند شما اینجا نمایش داده می‌شود.",
    stageLabel: "پیش‌نمایش سند. برای کشیدن کادر سیاه پوشاندن بکشید، یا با کلیدهای جهت‌نما و اینتر کادر را با صفحه‌کلید بگذارید.",
    undoBox: "واگرداندن آخرین کادر",
    clearBoxes: "پاک کردن کادرها",
    boxCountLabel: "تعداد کادرهای پوشاندن",
    boxCountOne: "{count} کادر",
    boxCountOther: "{count} کادر",
    step3Title: "زیر سقف حجم جا شوید",
    targetSizeLegend: "حداکثر حجم هدف",
    presetGroupLabel: "حجم‌های آماده",
    presetLabel: "{kb} KB",
    kbNote: "اینجا ۱ KB برابر ۱٬۰۰۰ بایت است، پس نتیجه در درگاه‌هایی که ۱ KB را ۱٬۰۲۴ بایت حساب می‌کنند هم جا می‌شود. شمار دقیق بایت‌ها همراه نتیجه نمایش داده می‌شود.",
    customKbLabel: "یا سقف خودتان را تعیین کنید (KB)",
    formatLabel: "قالب خروجی",
    formatJpeg: "JPEG — کوچک‌ترین حجم، بهترین برای عکس",
    formatWebp: "WebP — کم‌حجم، مرورگرهای امروزی",
    formatPng: "PNG — بدون افت کیفیت، شاید سقف دست‌یافتنی نباشد",
    maxDimLabel: "تغییر اندازه: بلندترین ضلع حداکثر",
    maxDimNoLimit: "بدون محدودیت",
    dimOption: "{n} پیکسل",
    pngNote: "PNG بدون افت کیفیت است، پس کیفیت را نمی‌توان پایین آورد. DocShield فقط می‌تواند ابعاد را کوچک کند و شاید سقف حجم باز هم دست‌یافتنی نباشد.",
    processBtn: "پوشاندن و فشرده‌سازی",
    downloadBtn: "دانلود نتیجه",
    factBefore: "قبل",
    factAfter: "بعد",
    factFinalDims: "ابعاد نهایی",
    factQuality: "کیفیت استفاده‌شده",
    factCap: "سقف حجم",
    privacyTitle: "حریم خصوصی در طراحی",
    privacy1: "۱۰۰٪ روی دستگاه شما: بدون بارگذاری، بدون حساب کاربری، بدون ردیابی و بدون هیچ درخواست بیرونی.",
    privacy2: "تصویر شما هرگز ذخیره نمی‌شود. فقط زبان و تنظیمات حجم و قالب شما ممکن است به‌صورت محلی به یاد سپرده شود.",
    privacy3: "پس از نخستین بارگذاری، آفلاین کار می‌کند. برای دسترسی سریع نصبش کنید.",
    installHint: "برای نصب: منوی مرورگر را باز کنید و «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را انتخاب کنید.",
    installedHint: "DocShield نصب شده است — کاملاً آفلاین کار می‌کند.",
    footerText: "DocShield — پیش از اشتراک‌گذاری، پوشاندن‌ها را با دقت بررسی کنید. پوشاندن دیداری فقط همان چیزی را پنهان می‌کند که پوشانده‌اید.",
    pxUnit: "پیکسل",
    unitByte: "بایت",
    unitKb: "KB",
    unitMb: "مگابایت",
    unitGb: "گیگابایت",
    notImage: "این پرونده تصویر نیست. DocShield روی عکس و تصویر صفحهٔ سندها کار می‌کند.",
    imageLoaded: "تصویر بارگذاری شد. روی هر بخش حساس بکشید تا پوشانده شود.",
    imageLoadedFirstOf: "تصویر بارگذاری شد. روی هر بخش حساس بکشید تا پوشانده شود. فقط نخستین پرونده از {total} پرونده بارگذاری شد.",
    couldNotRead: "خواندن آن تصویر ممکن نشد. یک عکس JPEG، PNG یا WebP را امتحان کنید.",
    cappedNote: "(نسخهٔ کاری به {dims} محدود شد تا این دستگاه بتواند آن را مطمئن پردازش کند)",
    boxAdded: "کادر {count} اضافه شد. در پروندهٔ دانلودی کاملاً سیاه خواهد بود.",
    boxTooSmallDrag: "آن کادر خیلی کوچک بود و اضافه نشد. مستطیل بزرگ‌تری بکشید.",
    boxTooSmall: "آن کادر خیلی کوچک بود و اضافه نشد.",
    firstCorner: "گوشهٔ نخست ثبت شد. با کلیدهای جهت‌نما حرکت کنید، سپس دوباره اینتر را بزنید.",
    boxCancelled: "کادر لغو شد.",
    boxesRemainingOne: "{count} کادر باقی مانده است.",
    boxesRemainingOther: "{count} کادر باقی مانده است.",
    allBoxesCleared: "همهٔ کادرها پاک شدند.",
    compressing: "در حال فشرده‌سازی روی دستگاه شما…",
    settingsDiscarded: "تنظیمات هنگام فشرده‌سازی تغییر کرد، پس آن نتیجه کنار گذاشته شد. دوباره «پوشاندن و فشرده‌سازی» را بزنید.",
    resAfterText: "{size} ({bytes} بایت)",
    losslessPng: "بدون افت کیفیت (PNG)",
    qualityValue: "{quality}٪",
    capMetText: "رعایت شد — حداکثر {kb} KB ({bytes} بایت) ✓",
    capNotMetText: "رعایت نشد — کوچک‌ترین حجم ممکن {size} بود. JPEG یا WebP، سقف بزرگ‌تر یا بُعد حداکثر کوچک‌تر را امتحان کنید.",
    doneCapMet: "انجام شد: {size}، زیر سقف {kb} KB شما. فراداده حذف شد. آمادهٔ دانلود است.",
    doneCapNotMet: "انجام شد، اما با این تنظیمات سقف حجم رعایت نشد. خلاصهٔ زیر را ببینید.",
    encodeFailed: "ساختن خروجی {format} ناموفق بود.",
    encodeUnsupported: "این مرورگر نمی‌تواند {format} بسازد. JPEG را امتحان کنید.",
    compressFailed: "هنگام فشرده‌سازی مشکلی پیش آمد.",
  },
};

/** Display names for output formats (kept Latin in both languages). */
const FORMAT_NAMES = { "image/jpeg": "JPEG", "image/webp": "WebP", "image/png": "PNG" };

/**
 * Pick the UI language: an explicit stored choice wins; otherwise a
 * Persian browser language means Persian, anything else English.
 */
function resolveLanguage(stored, navigatorLanguage) {
  if (stored === "fa" || stored === "en") return stored;
  const nav = String(navigatorLanguage || "").toLowerCase();
  return nav === "fa" || nav.startsWith("fa-") || nav.startsWith("fa_") ? "fa" : "en";
}

/** Locale-formatted number: Persian digits/grouping for fa, Latin for en. */
function formatNumber(value, lang, fractionDigits) {
  const options = fractionDigits == null ? {} : {
    minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits,
  };
  return new Intl.NumberFormat(lang === "fa" ? "fa-IR" : "en-US", options).format(value);
}

/**
 * Translate a key, interpolating {name} params. Numeric params are
 * localized automatically, so counts/caps/byte totals get Persian digits
 * in fa mode. Unknown keys fall back to English, then to the key itself.
 */
function translate(lang, key, params) {
  const dict = STRINGS[lang] || STRINGS.en;
  const text = dict[key] != null ? dict[key]
    : STRINGS.en[key] != null ? STRINGS.en[key] : key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => {
    const value = params[name];
    if (value == null) return match;
    return typeof value === "number" ? formatNumber(value, lang) : String(value);
  });
}

/** "4000 × 3000" (optionally with the localized px unit). */
function formatDims(width, height, lang, withUnit) {
  const dims = formatNumber(width, lang) + " × " + formatNumber(height, lang);
  return withUnit ? dims + " " + translate(lang, "pxUnit") : dims;
}

/* Decimal units throughout (1 KB = 1,000 bytes): a file at or under a
   "200 KB" cap here is also under portals that count 1 KB as 1,024 bytes.
   Display only: digits and unit names follow the UI language. */
function formatBytes(bytes, lang) {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1000) return formatNumber(Math.round(bytes), lang) + " " + translate(lang, "unitByte");
  const units = ["unitKb", "unitMb", "unitGb"];
  let value = bytes / 1000;
  let unit = 0;
  while (value >= 999.95 && unit < units.length - 1) { value /= 1000; unit++; }
  const digits = value >= 100 ? 0 : 1;
  return formatNumber(value, lang, digits) + " " + translate(lang, units[unit]);
}

function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

/** Exact byte cap for a KB setting (clamped to the supported 5–20,000 KB). */
function capBytesForKb(kb) {
  const n = Number(kb);
  return Math.round(clamp(Number.isFinite(n) && n > 0 ? n : 200, 5, 20000) * 1000);
}

/** Validate persisted settings; anything unexpected falls back to defaults. */
function sanitizeSettings(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const formats = ["image/jpeg", "image/webp", "image/png"];
  const maxDims = [0, 800, 1200, 1600, 2048];
  return {
    kb: capBytesForKb(s.kb) / 1000,
    format: formats.includes(s.format) ? s.format : "image/jpeg",
    maxDim: maxDims.includes(Number(s.maxDim)) ? Number(s.maxDim) : 0,
  };
}

/** Normalize a drag (any direction) into {x,y,w,h}; returns null if too small. */
function normalizeRect(x1, y1, x2, y2, minSize) {
  const min = minSize == null ? 4 : minSize;
  const rect = {
    x: Math.min(x1, x2), y: Math.min(y1, y2),
    w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
  };
  return rect.w >= min && rect.h >= min ? rect : null;
}

/** Dimensions after applying a longest-side limit (0 = no limit). */
function fitDimensions(width, height, maxDim) {
  if (!maxDim || Math.max(width, height) <= maxDim) return { width, height, scale: 1 };
  const scale = maxDim / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scale,
  };
}

/**
 * Cap working dimensions to what mobile browsers can actually allocate as a
 * canvas (iOS Safari rejects canvases over ~16.7M pixels; an oversized canvas
 * can silently come back blank, which must never happen to a redaction).
 */
function fitWithinPixels(width, height, maxPixels, maxSide) {
  const sideScale = Math.min(1, maxSide / Math.max(width, height));
  const areaScale = Math.min(1, Math.sqrt(maxPixels / (width * height)));
  const scale = Math.min(sideScale, areaScale);
  if (scale >= 1) return { width, height, scale: 1, capped: false };
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
    scale, capped: true,
  };
}

/**
 * Integer pixel rect for a redaction box at export scale, expanded outward
 * by 1px. Fractional fillRect edges anti-alias and can leave a partially
 * covered (readable) edge pixel; this guarantees full opaque coverage.
 */
function exportRect(box, sx, sy, canvasWidth, canvasHeight) {
  const x = clamp(Math.floor(box.x * sx) - 1, 0, canvasWidth);
  const y = clamp(Math.floor(box.y * sy) - 1, 0, canvasHeight);
  const right = clamp(Math.ceil((box.x + box.w) * sx) + 1, 0, canvasWidth);
  const bottom = clamp(Math.ceil((box.y + box.h) * sy) + 1, 0, canvasHeight);
  return { x, y, w: Math.max(0, right - x), h: Math.max(0, bottom - y) };
}

function extensionFor(mime) {
  return mime === "image/webp" ? "webp" : mime === "image/png" ? "png" : "jpg";
}

/**
 * Find the best encode at or under capBytes.
 * encode({quality, scale}) -> Promise<{size, ...}>; quality is null for PNG.
 * Strategy: highest quality first; binary-search quality; if even the lowest
 * quality is too big, shrink dimensions (estimated from the overshoot) and
 * retry. Returns {result, quality, scale, capMet, attempts}.
 */
async function fitToCap(encode, capBytes, options) {
  const opts = options || {};
  const lossless = !!opts.lossless;
  const maxQuality = opts.maxQuality == null ? 0.92 : opts.maxQuality;
  const minQuality = opts.minQuality == null ? 0.08 : opts.minQuality;
  const minScale = opts.minScale == null ? 0.08 : opts.minScale;
  let attempts = 0;
  let smallest = null;

  async function tryEncode(quality, scale) {
    attempts++;
    const result = await encode({ quality: lossless ? null : quality, scale });
    const entry = { result, quality: lossless ? null : quality, scale, size: result.size };
    if (!smallest || entry.size < smallest.size) smallest = entry;
    return entry;
  }

  let scale = 1;
  // At most ~14 dimension steps; each step is a handful of encodes.
  for (let step = 0; step < 14; step++) {
    if (lossless) {
      const entry = await tryEncode(null, scale);
      if (entry.size <= capBytes) return { ...entry, capMet: true, attempts };
      if (scale <= minScale) break;
      scale = Math.max(minScale, scale * clamp(Math.sqrt(capBytes / entry.size) * 0.92, 0.4, 0.9));
      continue;
    }

    const top = await tryEncode(maxQuality, scale);
    if (top.size <= capBytes) return { ...top, capMet: true, attempts };

    const bottom = await tryEncode(minQuality, scale);
    if (bottom.size > capBytes) {
      if (scale <= minScale) break;
      scale = Math.max(minScale, scale * clamp(Math.sqrt(capBytes / bottom.size) * 0.92, 0.4, 0.9));
      continue;
    }

    // Binary search: highest quality that still fits at this scale.
    let lo = minQuality, hi = maxQuality, best = bottom;
    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      const entry = await tryEncode(mid, scale);
      if (entry.size <= capBytes) { best = entry; lo = mid; } else { hi = mid; }
    }
    return { ...best, capMet: true, attempts };
  }
  return { ...smallest, capMet: smallest.size <= capBytes, attempts };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    STRINGS, FORMAT_NAMES, resolveLanguage, formatNumber, translate, formatDims,
    formatBytes, clamp, capBytesForKb, sanitizeSettings, normalizeRect,
    fitDimensions, fitWithinPixels, exportRect, extensionFor, fitToCap,
  };
}

/* ---------------- Browser app ---------------- */
if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const els = {
    dropzone: $("dropzone"), fileInput: $("fileInput"), stage: $("stage"),
    stageWrap: $("stageWrap"), stageEmpty: $("stageEmpty"),
    undo: $("undoBtn"), clear: $("clearBtn"), boxCount: $("boxCount"),
    originalInfo: $("originalInfo"), origName: $("origName"),
    origSize: $("origSize"), origDims: $("origDims"),
    customKb: $("customKb"), presetRow: $("presetRow"),
    format: $("formatSelect"), maxDim: $("maxDimSelect"), pngNote: $("pngNote"),
    process: $("processBtn"), download: $("downloadBtn"),
    resultInfo: $("resultInfo"), resBefore: $("resBefore"), resAfter: $("resAfter"),
    resDims: $("resDims"), resQuality: $("resQuality"), resCap: $("resCap"),
    status: $("status"), install: $("installBtn"), installHint: $("installHint"),
  };

  let image = null;          // HTMLImageElement (decoded, in memory only)
  let originalFile = null;   // {name, size}
  let working = null;        // stage/export pixel dims (capped for canvas limits)
  let boxes = [];            // rects in working-image pixel coordinates
  let drag = null;           // {x1,y1,x2,y2,pointerId} in working coordinates
  let kbCursor = null;       // keyboard redaction cursor {x,y,anchor}
  let kbCursorVisible = false;
  let resultUrl = null;
  let resultGeneration = 0;  // bumped whenever a shown/pending result goes stale
  let currentLang = "en";
  let lastStatus = null;     // {key, params} so a language switch re-renders it
  let lastResult = null;     // raw result numbers, re-rendered per language
  let isInstalled = false;
  const langBtns = document.querySelectorAll(".lang-btn");
  const metaDescription = document.querySelector('meta[name="description"]');

  /* Param values may be functions of the language (e.g. a formatted size),
     so re-rendering after a language switch never shows stale-language text. */
  function t(key, params) {
    if (!params) return translate(currentLang, key);
    const resolved = {};
    for (const name of Object.keys(params)) {
      resolved[name] = typeof params[name] === "function"
        ? params[name](currentLang) : params[name];
    }
    return translate(currentLang, key, resolved);
  }
  function setStatus(key, params) {
    lastStatus = { key, params };
    els.status.textContent = t(key, params);
  }
  /* Errors carry a translation key; the catch block renders it in the
     language current at display time (browser error text is never shown). */
  function i18nError(key, params) {
    const err = new Error(key);
    err.i18nKey = key;
    err.i18nParams = params;
    return err;
  }

  function renderOriginalInfo() {
    if (!image || !originalFile || !working) return;
    els.origName.textContent = originalFile.name;
    els.origSize.textContent = formatBytes(originalFile.size, currentLang);
    els.origDims.textContent =
      formatDims(image.naturalWidth, image.naturalHeight, currentLang, true) +
      (working.capped
        ? " " + t("cappedNote", {
            dims: formatDims(working.width, working.height, currentLang, true),
          })
        : "");
  }

  function renderResultInfo() {
    if (!lastResult) return;
    const r = lastResult;
    els.resBefore.textContent = formatBytes(r.beforeSize, currentLang) +
      " (" + formatDims(r.beforeWidth, r.beforeHeight, currentLang) + ")";
    els.resAfter.textContent = t("resAfterText", {
      size: formatBytes(r.afterSize, currentLang), bytes: r.afterSize,
    });
    els.resDims.textContent = formatDims(r.width, r.height, currentLang, true);
    els.resQuality.textContent = r.quality == null
      ? t("losslessPng")
      : t("qualityValue", { quality: Math.round(r.quality * 100) });
    els.resCap.textContent = r.capMet
      ? t("capMetText", { kb: r.kb, bytes: r.capBytes })
      : t("capNotMetText", { size: formatBytes(r.afterSize, currentLang) });
  }

  /**
   * Switch the whole UI language. Only the dedicated language key is
   * written (and only on an explicit user choice); image, boxes, result
   * and size/format settings are untouched, so nothing goes stale.
   */
  function applyLanguage(lang, saveChoice) {
    currentLang = lang === "fa" ? "fa" : "en";
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === "fa" ? "rtl" : "ltr";
    document.title = t("docTitle");
    if (metaDescription) metaDescription.setAttribute("content", t("metaDescription"));
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      el.setAttribute("aria-label", t(el.dataset.i18nAria));
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", t(el.dataset.i18nPlaceholder));
    });
    langBtns.forEach((btn) => {
      const active = btn.dataset.lang === currentLang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll(".step").forEach((el) => {
      el.textContent = formatNumber(Number(el.dataset.step), currentLang);
    });
    els.presetRow.querySelectorAll(".preset").forEach((btn) => {
      btn.textContent = t("presetLabel", { kb: Number(btn.dataset.kb) });
    });
    els.maxDim.querySelectorAll("option[data-dim]").forEach((opt) => {
      opt.textContent = t("dimOption", { n: Number(opt.dataset.dim) });
    });
    if (isInstalled) els.installHint.textContent = t("installedHint");
    updateBoxUi();
    renderOriginalInfo();
    renderResultInfo();
    if (lastStatus) els.status.textContent = t(lastStatus.key, lastStatus.params);
    if (saveChoice) {
      try { localStorage.setItem("docshield-language", currentLang); }
      catch (_) { /* storage unavailable: language still applies now */ }
    }
  }
  langBtns.forEach((btn) => {
    btn.addEventListener("click", () => applyLanguage(btn.dataset.lang, true));
  });

  /* Settings only — never the image. */
  function saveSettings() {
    try {
      localStorage.setItem("docshield-settings", JSON.stringify({
        kb: Number(els.customKb.value), format: els.format.value,
        maxDim: Number(els.maxDim.value),
      }));
    } catch (_) { /* storage unavailable: fine */ }
  }
  function loadSettings() {
    try {
      const parsed = JSON.parse(localStorage.getItem("docshield-settings") || "null");
      if (!parsed) return;
      const s = sanitizeSettings(parsed);
      els.customKb.value = s.kb;
      els.format.value = s.format;
      els.maxDim.value = String(s.maxDim);
      syncPresets(); syncPngNote();
    } catch (_) { /* ignore corrupt settings */ }
  }

  function syncPresets() {
    const kb = String(Number(els.customKb.value));
    els.presetRow.querySelectorAll(".preset").forEach((b) => {
      const active = b.dataset.kb === kb;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
  }
  function syncPngNote() { els.pngNote.hidden = els.format.value !== "image/png"; }

  /* ---------- Load image ---------- */
  function loadFile(file, extraCount) {
    if (!file) return;
    // Some pickers report an empty type for decodable images; try those and
    // let the decoder decide. A known non-image type is rejected up front.
    if (file.type && !file.type.startsWith("image/")) {
      setStatus("notImage");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      image = img;
      originalFile = { name: file.name, size: file.size };
      boxes = []; drag = null; kbCursor = null;
      invalidateResult();
      working = fitWithinPixels(img.naturalWidth, img.naturalHeight, 16000000, 8192);
      els.stage.width = working.width;
      els.stage.height = working.height;
      els.stageWrap.hidden = false;
      els.stageEmpty.hidden = true;
      els.originalInfo.hidden = false;
      renderOriginalInfo();
      els.process.disabled = false;
      draw();
      updateBoxUi();
      if (extraCount) setStatus("imageLoadedFirstOf", { total: extraCount + 1 });
      else setStatus("imageLoaded");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus("couldNotRead");
    };
    img.src = url;
  }

  els.dropzone.addEventListener("click", () => els.fileInput.click());
  els.dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); els.fileInput.click(); }
  });
  els.fileInput.addEventListener("change", () => {
    loadFile(els.fileInput.files[0]);
    els.fileInput.value = ""; // allow re-choosing the same file
  });
  ["dragenter", "dragover"].forEach((t) => els.dropzone.addEventListener(t, (e) => {
    e.preventDefault(); els.dropzone.classList.add("is-drag");
  }));
  ["dragleave", "drop"].forEach((t) => els.dropzone.addEventListener(t, (e) => {
    e.preventDefault(); els.dropzone.classList.remove("is-drag");
  }));
  els.dropzone.addEventListener("drop", (e) =>
    loadFile(e.dataTransfer.files[0], e.dataTransfer.files.length - 1));
  document.addEventListener("dragover", (e) => e.preventDefault());
  document.addEventListener("drop", (e) => e.preventDefault());

  /* ---------- Redaction drawing ---------- */
  function draw() {
    if (!image) return;
    const ctx = els.stage.getContext("2d");
    ctx.drawImage(image, 0, 0, els.stage.width, els.stage.height);
    ctx.fillStyle = "#000";
    for (const b of boxes) {
      const r = exportRect(b, 1, 1, els.stage.width, els.stage.height);
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    if (drag) {
      const r = normalizeRect(drag.x1, drag.y1, drag.x2, drag.y2, 1);
      if (r) {
        ctx.fillStyle = "rgba(0,0,0,.82)";
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = Math.max(2, els.stage.width / 400);
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      }
    }
    if (kbCursor && kbCursorVisible && document.activeElement === els.stage) {
      const r = Math.max(6, els.stage.width / 120);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = Math.max(2, els.stage.width / 400);
      ctx.beginPath();
      ctx.moveTo(kbCursor.x - r, kbCursor.y); ctx.lineTo(kbCursor.x + r, kbCursor.y);
      ctx.moveTo(kbCursor.x, kbCursor.y - r); ctx.lineTo(kbCursor.x, kbCursor.y + r);
      ctx.stroke();
      if (kbCursor.anchor) {
        const a = normalizeRect(kbCursor.anchor.x, kbCursor.anchor.y, kbCursor.x, kbCursor.y, 1);
        if (a) ctx.strokeRect(a.x, a.y, a.w, a.h);
      }
    }
  }

  function pointerToImage(e) {
    const rect = els.stage.getBoundingClientRect();
    return {
      x: clamp((e.clientX - rect.left) / rect.width, 0, 1) * els.stage.width,
      y: clamp((e.clientY - rect.top) / rect.height, 0, 1) * els.stage.height,
    };
  }

  els.stage.addEventListener("pointerdown", (e) => {
    if (!image || drag) return; // ignore extra fingers mid-drag
    kbCursorVisible = false;
    e.preventDefault();
    els.stage.setPointerCapture(e.pointerId);
    const p = pointerToImage(e);
    drag = { x1: p.x, y1: p.y, x2: p.x, y2: p.y, pointerId: e.pointerId };
  });
  els.stage.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const p = pointerToImage(e);
    drag.x2 = p.x; drag.y2 = p.y;
    draw();
  });
  function endDrag(commit) {
    if (!drag) return;
    if (commit) {
      const min = Math.max(4, els.stage.width / 200);
      const rect = normalizeRect(drag.x1, drag.y1, drag.x2, drag.y2, min);
      if (rect) {
        boxes.push(rect);
        invalidateResult();
        setStatus("boxAdded", { count: boxes.length });
      } else if (Math.abs(drag.x2 - drag.x1) > 2 || Math.abs(drag.y2 - drag.y1) > 2) {
        setStatus("boxTooSmallDrag");
      }
    }
    drag = null;
    draw(); updateBoxUi();
  }
  els.stage.addEventListener("pointerup", (e) => {
    if (drag && e.pointerId === drag.pointerId) endDrag(true);
  });
  els.stage.addEventListener("pointercancel", (e) => {
    if (drag && e.pointerId === drag.pointerId) endDrag(false);
  });

  /* Keyboard redaction: arrows move, Enter sets/commits a corner, Esc cancels. */
  els.stage.addEventListener("focus", () => {
    if (image && !kbCursor) {
      kbCursor = { x: els.stage.width / 2, y: els.stage.height / 2, anchor: null };
    }
    draw();
  });
  els.stage.addEventListener("blur", draw);
  els.stage.addEventListener("keydown", (e) => {
    if (!image) return;
    if (!kbCursor) {
      kbCursor = { x: els.stage.width / 2, y: els.stage.height / 2, anchor: null };
    }
    if (e.key.startsWith("Arrow") || e.key === "Enter") kbCursorVisible = true;
    const step = Math.max(2, els.stage.width / (e.shiftKey ? 40 : 200));
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0],
                    ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      kbCursor.x = clamp(kbCursor.x + moves[e.key][0], 0, els.stage.width);
      kbCursor.y = clamp(kbCursor.y + moves[e.key][1], 0, els.stage.height);
      draw();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!kbCursor.anchor) {
        kbCursor.anchor = { x: kbCursor.x, y: kbCursor.y };
        setStatus("firstCorner");
      } else {
        const rect = normalizeRect(kbCursor.anchor.x, kbCursor.anchor.y,
                                   kbCursor.x, kbCursor.y, 2);
        kbCursor.anchor = null;
        if (rect) {
          boxes.push(rect); invalidateResult(); updateBoxUi();
          setStatus("boxAdded", { count: boxes.length });
        } else {
          setStatus("boxTooSmall");
        }
      }
      draw();
    } else if (e.key === "Escape" && kbCursor.anchor) {
      kbCursor.anchor = null; draw();
      setStatus("boxCancelled");
    }
  });

  function updateBoxUi() {
    els.boxCount.textContent = t(
      boxes.length === 1 ? "boxCountOne" : "boxCountOther", { count: boxes.length });
    els.undo.disabled = boxes.length === 0;
    els.clear.disabled = boxes.length === 0;
  }
  els.undo.addEventListener("click", () => {
    boxes.pop(); invalidateResult(); draw(); updateBoxUi();
    setStatus(boxes.length === 1 ? "boxesRemainingOne" : "boxesRemainingOther",
      { count: boxes.length });
  });
  els.clear.addEventListener("click", () => {
    boxes = []; invalidateResult(); draw(); updateBoxUi();
    setStatus("allBoxesCleared");
  });
  document.addEventListener("keydown", (e) => {
    const t = e.target;
    const editing = t && (t.tagName === "INPUT" || t.tagName === "SELECT" ||
                          t.tagName === "TEXTAREA" || t.isContentEditable);
    if (!editing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && boxes.length) {
      e.preventDefault(); els.undo.click();
    }
  });

  /* ---------- Controls ---------- */
  els.presetRow.addEventListener("click", (e) => {
    const btn = e.target.closest(".preset");
    if (!btn) return;
    els.customKb.value = btn.dataset.kb;
    syncPresets(); saveSettings(); invalidateResult();
  });
  els.customKb.addEventListener("input", () => {
    syncPresets(); saveSettings(); invalidateResult();
  });
  els.format.addEventListener("change", () => {
    syncPngNote(); saveSettings(); invalidateResult();
  });
  els.maxDim.addEventListener("change", () => { saveSettings(); invalidateResult(); });

  function clearResult() {
    lastResult = null;
    if (resultUrl) { URL.revokeObjectURL(resultUrl); resultUrl = null; }
    els.download.hidden = true;
    els.resultInfo.hidden = true;
  }
  /* Any change to image/boxes/settings makes a previous result stale. */
  function invalidateResult() { resultGeneration++; clearResult(); }

  /* ---------- Export ---------- */
  function renderCanvas(scale, base, snap) {
    const w = Math.max(1, Math.round(base.width * scale));
    const h = Math.max(1, Math.round(base.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (snap.mime === "image/jpeg") {
      // JPEG has no transparency: white first so transparent areas don't go
      // black. PNG/WebP keep their alpha channel untouched.
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(snap.image, 0, 0, w, h);
    // Irreversible: solid black baked into the pixels, expanded to whole
    // pixels so no anti-aliased edge can leak part of a covered character.
    const sx = w / snap.working.width, sy = h / snap.working.height;
    ctx.fillStyle = "#000";
    for (const b of snap.boxes) {
      const r = exportRect(b, sx, sy, w, h);
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    return canvas;
  }

  function canvasToBlob(canvas, mime, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(i18nError("encodeFailed", { format: FORMAT_NAMES[mime] || mime }));
      }, mime, quality == null ? undefined : quality);
    });
  }

  els.process.addEventListener("click", async () => {
    if (!image) return;
    const capBytes = capBytesForKb(els.customKb.value);
    const kb = capBytes / 1000;
    els.customKb.value = kb;
    syncPresets();
    const mime = els.format.value;
    // Snapshot everything the encode reads, so mid-process changes cannot
    // mix two images/box sets into one download.
    const snap = {
      image, working, boxes: boxes.slice(),
      originalFile, mime,
    };
    const generation = resultGeneration;
    const base = fitDimensions(working.width, working.height, Number(els.maxDim.value));
    els.process.disabled = true;
    setStatus("compressing");
    try {
      let cachedCanvas = null, cachedScale = null;
      const encode = async ({ quality, scale }) => {
        if (scale !== cachedScale) {
          cachedCanvas = renderCanvas(scale, base, snap);
          cachedScale = scale;
        }
        const canvas = cachedCanvas;
        const blob = await canvasToBlob(canvas, mime, quality);
        // Some browsers silently fall back to PNG for unsupported types.
        if (blob.type !== mime) {
          throw i18nError("encodeUnsupported", { format: FORMAT_NAMES[mime] || mime });
        }
        return { size: blob.size, blob, width: canvas.width, height: canvas.height };
      };
      const fit = await fitToCap(encode, capBytes, { lossless: mime === "image/png" });
      if (generation !== resultGeneration) {
        setStatus("settingsDiscarded");
        return;
      }
      const { blob, width, height } = fit.result;

      clearResult();
      resultUrl = URL.createObjectURL(blob);
      els.download.href = resultUrl;
      els.download.download = "docshield-redacted." + extensionFor(mime);
      els.download.hidden = false;
      els.resultInfo.hidden = false;
      lastResult = {
        beforeSize: snap.originalFile.size,
        beforeWidth: snap.image.naturalWidth, beforeHeight: snap.image.naturalHeight,
        afterSize: blob.size, width, height,
        quality: fit.quality, capMet: fit.capMet, kb, capBytes,
      };
      renderResultInfo();
      if (fit.capMet) {
        setStatus("doneCapMet", {
          size: () => formatBytes(blob.size, currentLang), kb,
        });
      } else {
        setStatus("doneCapNotMet");
      }
      els.download.focus();
    } catch (err) {
      if (err && err.i18nKey) setStatus(err.i18nKey, err.i18nParams);
      else setStatus("compressFailed");
    } finally {
      els.process.disabled = false;
    }
  });

  /* ---------- Install prompt + service worker ---------- */
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    els.install.hidden = false;
  });
  els.install.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => null);
    deferredPrompt = null;
    els.install.hidden = true;
  });
  window.addEventListener("appinstalled", () => {
    isInstalled = true;
    els.install.hidden = true;
    els.installHint.textContent = t("installedHint");
  });

  /* Stored choice wins; otherwise Persian browser language -> Persian.
     Detection alone is not persisted, and the existing settings key is
     never touched here. The inline head script already set lang/dir for
     first paint using the same rule. */
  let storedLanguage = null;
  try { storedLanguage = localStorage.getItem("docshield-language"); }
  catch (_) { /* storage unavailable: fall back to browser language */ }
  applyLanguage(resolveLanguage(storedLanguage, navigator.language));
  loadSettings();
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {
        /* Offline support is a bonus; the tool still works without it. */
      });
    });
  }
}
