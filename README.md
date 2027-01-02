# AuraColor 4K

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/wordmark-dark.svg"><img src="docs/readme/wordmark-light.svg" alt="AuraColor 4K" width="314" height="36"></picture>

![Node 22.14+](https://img.shields.io/badge/Node-22.14%2B-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=nodedotjs) [![License MIT](https://img.shields.io/badge/License-MIT-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=github)](LICENSE) [![CI Checks](https://img.shields.io/badge/CI-Checks-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=githubactions)](https://github.com/aunysillyme-dev/auracolor-4k/actions/workflows/ci.yml) [![Open in Codespaces](https://img.shields.io/badge/Open%20in-Codespaces-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=github)](https://codespaces.new/aunysillyme-dev/auracolor-4k)

**Correct a color cast, compare the result and save a full-resolution or 4K PNG in your browser.**

[Open the full editor](https://auracolor.aunysillyme.dev/) · [Open the compact Community editor](https://auracolor.aunysillyme.dev/community/)

Version 0.3.0 includes the [full website editor](studio/) and the [compact, single-file editor](src/). Both let you edit and save locally without a key. The full editor includes the ten-image gallery, per-image history, Natural and Adaptive correction, Scene-aware editing, sharpening and depth. The compact editor fits in one HTML file you can open from disk.

The official site also connects to **AuraLume** for optional online renders and **Projects** for cloud saves. This repository includes the browser clients. The services run separately. See [what leaves your device](NOTICE.md).

| What you want to do | What to use |
| --- | --- |
| Take the orange cast out of a picture | Sample a white wall with **Neutral** |
| Bring back dark tones in a washed-out image | Choose **Black** or **Black point** and tap a deep shadow |
| Find out how much a color changed | Point at a pixel and compare its two hex values |
| Check the edit at a glance | Drag the divider in **Wipe** |
| Try a 4K example without using render minutes | Choose a thumbnail, then **Try demo** → **4K** → **Download demo 4K PNG** |
| Make a larger copy of your edit on this device | Choose **4K** → **Save standard 4K PNG** or use **4K resize** in Community |

![](docs/readme/divider.svg)

<a id="quick-start"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-01-light.svg"><img src="docs/readme/section-01.svg" alt="01 / Quick start" width="550" height="40"></picture>

### Run the full website locally

Use Node.js 22.14+ and npm from the repository root. The fetch step downloads the pinned public gallery, branding and scene files from [AuraColor](https://auracolor.aunysillyme.dev/). Use Python 3 or another static server to serve the output at the site root.

```sh
npm ci
npm run fetch:studio
npm run build:studio
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/studio
```

Open [the local editor](http://127.0.0.1:8000/). Choose a thumbnail and drag the divider to compare it with a saved Quality render. **Try demo** opens the original for editing. Use **Add images** to work on several files in one tab. The default build runs without a backend. See the [build guide](docs/BUILD.md) for the connected configuration and tests.

### Build a portable copy

After `npm ci`, run `npm run build` and open `dist/AuraColor-4K-Community.html` directly. You can skip the studio downloads. Try Stillwater, then choose **Open image**, drop a file or paste a JPG, PNG or WebP.

> [!TIP]
> In [Community](https://auracolor.aunysillyme.dev/community/), choose **Download editor for offline use** to skip the build. Save your photo separately with **Save PNG**. For online renders, replace any pre-release copy through v0.2.2 with the current download.

![](docs/readme/divider.svg)

<a id="color-and-detail"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-02-light.svg"><img src="docs/readme/section-02.svg" alt="02 / Color and detail" width="550" height="40"></picture>

1. Start with **Natural** for separate adjustments to shadows, midtones and highlights. Compare it with **Adaptive** for a whole-image correction.
2. Choose **Neutral** and tap a gray or white object. Use **Black** to set a deep shadow.
3. If a sunset loses its warmth, try **Recover warm light**. Choose **Pop** and compare against **Color only** to judge sharpening and depth.
4. Try [Scene-aware](docs/SCENE.md) to adjust local contrast using object and depth estimates. For your own image, **Run on this device** downloads about 101 MB on first use and analyzes the photo in the browser.

In the compact editor, **Temperature**, **Tint**, **Brightness**, **Contrast** and **Saturation** adjust one image at a time. **Clear** removes samples. **Reset** also clears sliders and the plugin.

Both builds keep up to 50 edits per open image. Use **Undo** (Ctrl+Z or ⌘Z) and **Redo** (add Shift). A slider drag counts as one step. Save your edits before you close or reload the tab.

![](docs/readme/divider.svg)

<a id="export"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-03-light.svg"><img src="docs/readme/section-03.svg" alt="03 / Export" width="550" height="40"></picture>

**Save PNG** exports the original dimensions in the full editor. For a larger local copy, open **4K** and select **Save standard 4K PNG**. In Community choose **Original size** or **4K resize**, then **Save PNG**.

A 1,600 × 900 image becomes 3,840 × 2,160. A square becomes 3,840 × 3,840. Larger originals keep their dimensions. The browser interpolates new pixels. Keep the original for fine text, faces and color-critical work.

The full editor accepts up to 25 megapixels per image. Community and the online render interface accept up to 16 megapixels. All three limit each side to 16,384 pixels. Large canvases also need enough device memory. Local export preserves transparency and creates a new PNG from canvas pixels without copying the source file's metadata.

![](docs/readme/divider.svg)

<a id="plugins"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-04-light.svg"><img src="docs/readme/section-04.svg" alt="04 / Plugins" width="550" height="40"></picture>

In the compact editor, select **Monochrome** in the Plugin menu to try the included example.

1. Implement the [TypeScript plugin interface](src/core.ts) with an ID, display name and synchronous `apply` function.
2. Add it to the `plugins` array.
3. Test it with synthetic RGBA pixels.
4. Rebuild with `npm run build`.

See the [worked plugin example](docs/PLUGINS.md). Only compile source you trust. A plugin has access to the pixels in the tab.

![](docs/readme/divider.svg)

<a id="editions"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-05-light.svg"><img src="docs/readme/section-05.svg" alt="05 / Editions" width="550" height="40"></picture>

| Editor | How to work offline | Optional services |
| --- | --- | --- |
| [Full website](https://auracolor.aunysillyme.dev/) | Wait for offline readiness, then reopen in the same browser | Same-origin AuraLume and Projects |
| Self-hosted studio | Serve the built files locally or use the offline cache | The connected build needs compatible services on your own origin |
| [Community](https://auracolor.aunysillyme.dev/community/) | Download the HTML and open it directly | Hosted copies use their own origin. The downloaded file defaults to `https://auracolor.aunysillyme.dev` |

The studio can cache the editor and public demo resources. It fetches full demo PNGs only when requested. Demo downloads show the saved Quality result at 100% grade. To keep your edits, choose local export. Stillwater uses only local export. Neither demo workflow spends render minutes.

**To request an online render**

1. Open your own image. On the full website, open **4K**.
2. Choose **Auto grade** or an enlargement mode. Adjust **Grade strength** for gentler correction or choose **Keep my grade** to skip automatic grading during enlargement.
3. Review the destination and privacy terms before sending a sensitive photo.
4. Choose **Send pixels & save PNG** to submit one full-resolution frame. The dialog identifies the pixels being sent. The filename and original metadata stay on your device.

The official service shares **100 minutes each month** across all users. Time resets on the first day of each month at 00:00 UTC. If there is too little time left for your render, you can request more time by [emailing Auny](mailto:auny@aunysillyme.com?subject=AuraColor%204K%20-%20More%20AuraLume%20time) or [sending a DM on X](https://x.com/messages/compose?recipient_id=153438388). Local editing and **Save PNG** stay available without using any minutes.

```mermaid
flowchart LR
  Photo --> Editor
  Editor -->|Save PNG| Local[Browser export]
  Editor -->|Save project| Projects[Original file and settings]
  Editor -->|User chooses Send| Service[Online processor]
  Service -->|Rendered pixels| PNG[Browser encodes PNG]
```

Independent hosts can run the local editor alone or build with `npm run build:studio -- --connected` for the same-origin service controls. Supply your own [v1 render interface](docs/API.md) and Projects backend for these features. AuraLume's proprietary implementation and weights stay outside this repository. See [licensing and privacy](NOTICE.md).

![](docs/readme/divider.svg)

<a id="faq"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-06-light.svg"><img src="docs/readme/section-06.svg" alt="06 / FAQ" width="550" height="40"></picture>

### Can I use Community without an API key?

Yes. Both the default studio and the portable HTML support local editing without a key.

### Does 4K resize run a neural model?

- **4K resize** uses browser interpolation.
- **Classic** and **Turbo** are online resize options that support transparency.
- **Grade + Fast 4K** and **Grade + Quality 4K** use an online neural processor when available.

### Does choosing an image upload it?

- Opening, editing and choosing **Save PNG** keep the photo on your device.
- **Send pixels & save PNG** sends a frame for processing. **Save project** uploads the original file, including any embedded metadata, and current settings to your account. The edit history stays in this tab.

### Can I keep editing after a failed render?

Yes. The same local controls and **Save PNG** are available.

### How do I remove it?

1. Save any edits you want to keep.
2. Close the tab.
3. Delete the HTML file. Developers can also remove the checkout after saving their work.
4. If you used the official site, clear its site data in the browser to remove the cached editor.

![](docs/readme/divider.svg)

<a id="contributing"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-07-light.svg"><img src="docs/readme/section-07.svg" alt="07 / Contributing" width="550" height="40"></picture>

A useful first contribution is a keyboard interaction test, a small filter or a reproducible color correction example.

1. Read [Contributing](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md).
2. Run the [checks for the build you changed](docs/BUILD.md#verification).
3. Include your results in a pull request.
4. If you are an outside contributor, read [CLA.md](CLA.md) and check the agreement in your own pull request if you agree.

For agents, start with [llms.txt](llms.txt) and [AGENTS.md](AGENTS.md). The headless test command is `npm test`.

Read the [build plan](docs/BUILD.md), [release checklist](RELEASING.md), [changelog](CHANGELOG.md) and [private reporting guide](SECURITY.md).

![](docs/readme/divider.svg)

<a id="credits"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-08-light.svg"><img src="docs/readme/section-08.svg" alt="08 / Credits" width="550" height="40"></picture>

Created by [Auny](https://github.com/aunysillyme) at Auny LLC. See [credits](CREDITS.md) and [source notes](docs/PROVENANCE.md).

The browser source is under the [MIT License](LICENSE). The [notice](NOTICE.md) explains the separate terms for AuraLume, branding, images and scene assets.
