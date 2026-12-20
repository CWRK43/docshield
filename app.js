"use strict";
/* DocShield — 100% on-device redaction + metadata strip + precise size cap.
   Pure helpers are exported for Node tests; DOM code only runs in a browser. */

/* ---------------- Pure logic (testable) ---------------- */

/* Decimal units throughout (1 KB = 1,000 bytes): a file at or under a
   "200 KB" cap here is also under portals that count 1 KB as 1,024 bytes. */
function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1000) return Math.round(bytes) + " B";
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1000;
  let unit = 0;
  while (value >= 999.95 && unit < units.length - 1) { value /= 1000; unit++; }
  return (value >= 100 ? value.toFixed(0) : value.toFixed(1)) + " " + units[unit];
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

  function setStatus(msg) { els.status.textContent = msg; }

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
      setStatus("That file is not an image. DocShield works on document photos and screenshots.");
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
      els.origName.textContent = file.name;
      els.origSize.textContent = formatBytes(file.size);
      els.origDims.textContent = img.naturalWidth + " × " + img.naturalHeight + " px" +
        (working.capped
          ? " (working copy capped to " + working.width + " × " + working.height +
            " px so this device can process it reliably)"
          : "");
      els.process.disabled = false;
      draw();
      updateBoxUi();
      setStatus("Image loaded. Drag over each sensitive area to cover it." +
        (extraCount ? " Only the first of " + (extraCount + 1) + " files was loaded." : ""));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus("Could not read that image. Try a JPEG, PNG, or WebP photo.");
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
        setStatus("Box " + boxes.length + " added. It will be solid black in the download.");
      } else if (Math.abs(drag.x2 - drag.x1) > 2 || Math.abs(drag.y2 - drag.y1) > 2) {
        setStatus("That box was too small and was not added. Drag a larger rectangle.");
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
        setStatus("First corner set. Move with the arrow keys, then press Enter again.");
      } else {
        const rect = normalizeRect(kbCursor.anchor.x, kbCursor.anchor.y,
                                   kbCursor.x, kbCursor.y, 2);
        kbCursor.anchor = null;
        if (rect) {
          boxes.push(rect); invalidateResult(); updateBoxUi();
          setStatus("Box " + boxes.length + " added. It will be solid black in the download.");
        } else {
          setStatus("That box was too small and was not added.");
        }
      }
      draw();
    } else if (e.key === "Escape" && kbCursor.anchor) {
      kbCursor.anchor = null; draw();
      setStatus("Box cancelled.");
    }
  });

  function updateBoxUi() {
    els.boxCount.textContent = boxes.length + (boxes.length === 1 ? " box" : " boxes");
    els.undo.disabled = boxes.length === 0;
    els.clear.disabled = boxes.length === 0;
  }
  els.undo.addEventListener("click", () => {
    boxes.pop(); invalidateResult(); draw(); updateBoxUi();
    setStatus(boxes.length + (boxes.length === 1 ? " box" : " boxes") + " remaining.");
  });
  els.clear.addEventListener("click", () => {
    boxes = []; invalidateResult(); draw(); updateBoxUi();
    setStatus("All boxes cleared.");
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
        else reject(new Error("Encoding failed for " + mime));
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
    setStatus("Compressing on your device…");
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
          throw new Error("This browser cannot encode " + mime + ". Try JPEG instead.");
        }
        return { size: blob.size, blob, width: canvas.width, height: canvas.height };
      };
      const fit = await fitToCap(encode, capBytes, { lossless: mime === "image/png" });
      if (generation !== resultGeneration) {
        setStatus("Settings changed while compressing, so that result was discarded. " +
                  "Press “Redact & compress” again.");
        return;
      }
      const { blob, width, height } = fit.result;

      clearResult();
      resultUrl = URL.createObjectURL(blob);
      els.download.href = resultUrl;
      els.download.download = "docshield-redacted." + extensionFor(mime);
      els.download.hidden = false;
      els.resultInfo.hidden = false;
      els.resBefore.textContent = formatBytes(snap.originalFile.size) +
        " (" + snap.image.naturalWidth + " × " + snap.image.naturalHeight + ")";
      els.resAfter.textContent = formatBytes(blob.size) + " (" + blob.size.toLocaleString() + " bytes)";
      els.resDims.textContent = width + " × " + height + " px";
      els.resQuality.textContent = fit.quality == null
        ? "Lossless (PNG)"
        : Math.round(fit.quality * 100) + "%";
      els.resCap.textContent = fit.capMet
        ? "Met — at or under " + kb + " KB (" + capBytes.toLocaleString() + " bytes) ✓"
        : "Not met — smallest possible was " + formatBytes(blob.size) +
          ". Try JPEG/WebP, a larger cap, or a smaller max dimension.";
      setStatus(fit.capMet
        ? "Done: " + formatBytes(blob.size) + ", under your " + kb + " KB cap. Metadata stripped. Ready to download."
        : "Done, but the cap could not be met with these settings. See the summary below.");
      els.download.focus();
    } catch (err) {
      setStatus(err && err.message ? err.message : "Something went wrong while compressing.");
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
    els.install.hidden = true;
    els.installHint.textContent = "DocShield is installed — it works fully offline.";
  });

  loadSettings();
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {
        /* Offline support is a bonus; the tool still works without it. */
      });
    });
  }
}
