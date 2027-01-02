# Changelog

## [0.3.1] - 2027-01-02

### Fixed

- Scene-aware analysis now declares variable mask dimensions for the browser segmentation model. This removes the ONNX output-size warning while preserving existing model downloads and image results.

## [0.3.0] - 2027-01-02

### Added

- Build the full website editor from public source, including ten demos, multiple open images, Natural and Adaptive correction, Scene-aware editing, responsive slider previews and offline reloads.
- Run the studio locally with `npm run fetch:studio` and `npm run build:studio`. The optional connected build includes the Projects and render clients. The hosted services and proprietary AuraLume processor stay separate.
- Undo and redo up to 50 edits per open image. The compact HTML now also offers Turbo, Grade strength and Keep my grade for online enlargement.

### Changed

- Download saved 4K Quality results for built-in studio demos or export your own edits locally. The compact Stillwater demo stays local. Neither uses render minutes.

- Use `https://auracolor.aunysillyme.dev` for the official site and for opt-in renders from newly downloaded copies. Older downloads still work offline. Download a fresh copy from [Community](https://auracolor.aunysillyme.dev/community/) to use online renders.

## [0.2.2] - 2026-12-31

### Added

- Request more AuraLume time by email or X direct message from the monthly limit notice. X opens in a new tab so your current edit stays open.

## [0.2.1] - 2026-12-31

### Changed

- Explain when the shared AuraLume allowance is too low for a render. Include the reset date, a way to request more time and a reminder that local export stays available.
- Give separate guidance for a busy renderer and temporary request limits.

## [0.2.0] - 2026-12-31

### Added

- One Community file for offline edits, local PNG export and opt-in online processing. Opening the file, selecting a photo and changing controls send no photos.
- Download the same file from the website. On the official origin, supported browsers cache the app shell for offline reloads.
- Stream progress during long renders. Keep local export usable after a failure, cancellation or network interruption.

### Changed

- `npm run build` replaces the former pair of builds. The companion `sw.js` supports website caching. The HTML file works on its own.

### Fixed

- The editor allows more time for large neural renders and keeps the Cancel action available. The standalone editor keeps the same offline behavior.

## [0.1.0] - 2026-12-31

### Added

- Standalone Community editor with a built-in landscape, five correction controls, two reference pickers, a histogram, sampled colors and a before-and-after view.
- PNG export at original size or a 3,840-pixel long edge using browser interpolation.
- Synchronous TypeScript plugin interface and a Monochrome example.
- Separate connected client with explicit pixel transfer and local export after an interrupted request.
- Licensing, contributor agreement, reproducible build steps, automated checks and browser tests.

### Limits

- One file at a time. No saved project or layer history.
- No proprietary processor, weights or service entitlement in this distribution.
