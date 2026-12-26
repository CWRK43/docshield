<div align="center">

<img src="preview.svg" alt="DocShield preview: a document with black redaction boxes and a 200 KB size cap" width="760">

# DocShield

**Redact sensitive areas of a document photo, strip its metadata, and compress it precisely under a size cap — 100% on your device.**

![PWA](https://img.shields.io/badge/PWA-installable-0b1020?style=flat-square)
![Offline](https://img.shields.io/badge/offline-after_first_load-067647?style=flat-square)
![EN / فارسی](https://img.shields.io/badge/EN_%2F_%D9%81%D8%A7%D8%B1%D8%B3%DB%8C-bilingual-b45309?style=flat-square)
![MIT](https://img.shields.io/badge/license-MIT-475467?style=flat-square)

[Live app](https://cwrk43.github.io/docshield/) · [All tools & guides](https://cwrk43.github.io/) · [فارسی](README.fa.md)

</div>

Upload portals love rejecting your ID scan: too big, wrong format. And the photo itself
quietly carries EXIF data — GPS location, camera model, timestamps — that you never meant
to share. DocShield fixes all three problems in one pass, entirely in your browser:
cover what must not be seen, re-encode to strip metadata, and land at or under an exact
size cap like 200 KB.

The UI is **bilingual English/Persian (فارسی)**: switch with the EN / فارسی buttons at
the top. Your choice is remembered on the device; on first visit a Persian browser
language gets the Persian, right-to-left UI with Persian numerals, anything else English.

## Features

- **Irreversible redaction** — drag rectangles (touch or mouse) over account numbers,
  addresses, signatures. Boxes are baked into the exported pixels as solid black; there
  is no layer to peel off. Undo, clear, and a live box count help you get it right.
- **Metadata stripping** — the export is re-encoded from canvas pixels, so EXIF, GPS,
  camera, and timestamp data from the original file are not carried over.
- **Precise size cap** — presets (50 / 100 / 200 / 500 KB) or your own number
  (5–20,000 KB, counting 1 KB = 1,000 bytes, so the result also fits portals that
  count 1 KB as 1,024 bytes). DocShield binary-searches encoding quality, and shrinks
  dimensions only if it has to, until the file is at or under your cap — and says so
  plainly if a cap turns out to be unreachable. You see the final size (with the exact
  byte count), dimensions, quality, and whether the cap was met.
- **Format choice** — JPEG or WebP for the smallest files, PNG when you need lossless
  (with an honest warning that a cap may be unreachable).
- **Optional resize** — cap the longest side (800 / 1200 / 1600 / 2048 px presets)
  for portals with pixel limits.
- **Before/after summary** — the original file's name, size, and dimensions, plus the
  result's size, dimensions, quality, and cap verdict.
- **Bilingual, true RTL** — full English/Persian UI with real right-to-left layout and
  Persian numerals in Persian mode; switching language never touches your image, boxes,
  or result.
- **Private by design** — no uploads, no accounts, no tracking, zero external requests.
  Your image is never stored; only your language and size/format settings may be
  remembered locally.
- **Installable & offline** — a PWA that works fully offline after the first load.
- **Accessible, mobile-first UI** — labelled controls, visible focus, live status
  updates, and keyboard placement of redaction boxes (arrow keys + Enter).

## How it works

1. You pick or drop an image. It is decoded locally and drawn to a canvas.
2. You drag black boxes over sensitive areas.
3. On export, DocShield renders the image plus boxes to a fresh canvas (this is what
   strips metadata: only pixels survive), then encodes it repeatedly — searching quality
   first, dimensions second — until the output fits your cap.
4. You download `docshield-redacted.jpg` (or `.webp` / `.png`). Nothing ever left the device.

## Install (PWA)

Open the deployed page in a modern browser, then:

- **Android / Chrome:** tap **Install app** when offered, or use the browser menu →
  *Install app* / *Add to Home screen*.
- **iOS / Safari:** Share → *Add to Home Screen*.
- **Desktop Chrome/Edge:** use the install icon in the address bar.

After the first load, DocShield works with no connection at all.

## Local development

No build step, no dependencies — vanilla HTML/CSS/JS.

```bash
git clone https://github.com/CWRK43/docshield.git
cd docshield
python3 -m http.server 8000
# open http://localhost:8000
```

A local server (rather than `file://`) is needed for the service worker and install prompt.

Run the logic tests (size-cap search, formatting, geometry, and English/Persian
translation coverage) with Node:

```bash
node tests/logic.test.js
```

## Limitations

- **Images only** — document photos and screenshots (JPEG/PNG/WebP and anything your
  browser can decode). PDF redaction is out of scope; screenshot or export the page first.
- **Redaction is visual** — DocShield hides exactly what you cover, nothing more.
  Zoom in, check edges, reflections, and second pages, and re-open the downloaded file
  to verify before sharing. It cannot detect sensitive text for you.
- **Very small caps cost quality** — fitting a detailed page under 50 KB means lower
  quality and/or smaller dimensions. The summary always tells you what was used.
- **PNG caps may be unreachable** — lossless encoding can only shrink dimensions.
- Re-encoding a JPEG always loses a little quality, even at the highest setting.
  Re-encoding also drops the original colour profile, so wide-gamut photos may shift
  slightly in colour. PNG/WebP exports keep transparency; JPEG flattens it onto white.
- **Animated images** (GIF, animated WebP/PNG) export as their first frame only.
- **Very large photos** (over ~16 megapixels, e.g. 48 MP phone shots) are processed
  from a working copy capped to what mobile browsers can reliably allocate as a
  canvas; the app tells you when this happens. Redaction coverage is unaffected.
- **Digits inside the number input** are rendered by the browser itself and may not be
  Persian in every browser; all other displayed numbers (sizes, dimensions, box counts)
  are Persian in Persian mode.

## Roadmap

- Pinch-zoom and pan while placing boxes on large documents
- Rotate / straighten before redacting
- Multiple pages in one session, each with its own cap check
- Optional "cover with blur" mode for non-sensitive context (clearly labelled reversible-looking)

## License

[MIT](LICENSE) © CWRK43
