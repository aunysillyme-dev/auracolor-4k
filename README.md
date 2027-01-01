# AuraColor 4K

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/wordmark-dark.svg"><img src="docs/readme/wordmark-light.svg" alt="AuraColor 4K" width="314" height="36"></picture>

![Node 22.14+](https://img.shields.io/badge/Node-22.14%2B-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=nodedotjs) [![License MIT](https://img.shields.io/badge/License-MIT-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=github)](LICENSE) [![CI Checks](https://img.shields.io/badge/CI-Checks-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=githubactions)](https://github.com/aunysillyme-dev/auracolor-4k/actions/workflows/ci.yml) [![Open in Codespaces](https://img.shields.io/badge/Open%20in-Codespaces-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=github)](https://codespaces.new/aunysillyme-dev/auracolor-4k)

**Correct a color cast, compare the change and save a full-resolution or 4K PNG in your browser.**

[Open AuraColor 4K](https://auracolor.aunysillyme.dev/) · [Open Community and download it for offline use](https://auracolor.aunysillyme.dev/community/)

Choose **Download editor for offline use** in Community. If you downloaded a GitHub pre-release through v0.2.2, get a fresh copy from Community to use online renders. Older copies still edit and export locally.

Community works online and offline in one HTML file. Editing and **Save PNG** run in your browser. When you’re online, you can choose **Send pixels & save PNG** to send the full edited image to AuraLume for processing.

```sh
npm ci --ignore-scripts && npm run build
```

| What you want to do | What to use |
| --- | --- |
| Take the orange cast out of a picture | Sample a white wall with **Neutral** |
| Bring back the dark end of a washed-out image | Choose **Black point** and tap a deep shadow |
| Find out how much a color changed | Point at a pixel and compare its two hex values |
| Check the edit at a glance | Drag **Wipe** or switch between **Original** and **Edited** |
| Make a larger copy on your device | Choose **4K resize** and **Save PNG** |
| Request automatic grading online | Choose **Auto grade** in AuraLume and **Send pixels & save PNG** |

![](docs/readme/divider.svg)

<a id="quick-start"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-01-light.svg"><img src="docs/readme/section-01.svg" alt="01 / Quick start" width="550" height="40"></picture>

1. Install Node.js 22.14+ with npm on a development machine.
2. Run the build command above from the repository root.
3. Open `dist/AuraColor-4K-Community.html` in a browser with Canvas 2D support.
4. Try the Stillwater demo. Drag the divider across the water and watch the colors change.
5. Choose **Open image**, drop a file or paste a JPG, PNG or WebP.
6. Save your edit before replacing the image or closing the tab.

> [!TIP]
> Choose **Download editor for offline use** to keep a copy of the editor. Save your image separately with **Save PNG**.

![](docs/readme/divider.svg)

<a id="color-and-detail"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-02-light.svg"><img src="docs/readme/section-02.svg" alt="02 / Color and detail" width="550" height="40"></picture>

1. Choose **Neutral** and tap something that should look gray or white.
2. Choose **Black point** and tap an area that should look close to black.
3. Adjust **Temperature** for blue or amber and **Tint** for green or magenta.
4. Balance **Brightness**, **Contrast** and **Saturation**. The gray histogram shows your original. Peach shows the edit.
5. Focus the wipe handle and press the arrow keys for a precise comparison.

**Clear** removes the samples. **Reset** also clears the sliders and the plugin. The original stays in memory until you replace it or close the tab.

![](docs/readme/divider.svg)

<a id="export"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-03-light.svg"><img src="docs/readme/section-03.svg" alt="03 / Export" width="550" height="40"></picture>

1. Choose **Original size** for the same dimensions, or **4K resize** for a 3,840-pixel long edge.
2. Select **Save PNG** to download a separate file.

A 1,600 × 900 image becomes 3,840 × 2,160. A square becomes 3,840 × 3,840. Larger originals keep their dimensions. The browser interpolates new pixels. Keep the original for fine text, faces and color-critical work.

The editor accepts one image up to 16 megapixels and 16,384 pixels on either side. Large canvases need enough device memory. Export preserves transparency. It creates a new PNG from canvas pixels and does not copy the source file's metadata.

![](docs/readme/divider.svg)

<a id="plugins"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-04-light.svg"><img src="docs/readme/section-04.svg" alt="04 / Plugins" width="550" height="40"></picture>

Select **Monochrome** in the Plugin menu to try the included example.

1. Implement the [TypeScript plugin interface](src/core.ts) with an ID, display name and synchronous `apply` function.
2. Add it to the `plugins` array.
3. Test it with synthetic RGBA pixels.
4. Rebuild with `npm run build`.

See the [worked plugin example](docs/PLUGINS.md). Only compile source you trust. A plugin has access to the pixels in the tab.

![](docs/readme/divider.svg)

<a id="editions"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-05-light.svg"><img src="docs/readme/section-05.svg" alt="05 / Editions" width="550" height="40"></picture>

The same HTML file runs from disk and on a website. In either case, you can make adjustments, run plugins, resize to 4K and save a PNG locally.

| Where you open the editor | How to work offline | Where an optional render goes |
| --- | --- | --- |
| Downloaded HTML file | Open the file in a browser | `https://auracolor.aunysillyme.dev` by default |
| [Hosted Community editor](https://auracolor.aunysillyme.dev/community/) | Reopen the page after the browser has cached it, or download the HTML | The same site |
| Independent website | Download the HTML | That site's own compatible service |

On the official site, supported browsers cache the editor after the first online visit. Photos stay out of that cache. Keep the downloaded HTML file for reliable offline use.

**To request an online render**

1. Check that the editor shows an available connection.
2. Choose **Auto grade** or a grading and 4K mode.
3. Review the destination and privacy terms before sending a sensitive photo.
4. Choose **Send pixels & save PNG** to submit your full edited image. The filename and original metadata stay on your device.

The official service shares **100 minutes each month** across all users. Time resets on the first day of each month at 00:00 UTC. If there is too little time left for your render, you can request more time by [emailing Auny](mailto:auny@aunysillyme.com?subject=AuraColor%204K%20-%20More%20AuraLume%20time) or [sending a DM on X](https://x.com/messages/compose?recipient_id=153438388). Local editing and **Save PNG** stay available without using any minutes.

```mermaid
flowchart LR
  Photo --> Editor
  Editor -->|Save PNG| Local[Browser export]
  Editor -->|User chooses Send| Service[Online processor]
  Service -->|Rendered pixels| PNG[Browser encodes PNG]
```

Independent hosts must provide their own [v1 render interface](docs/API.md) on the same origin. Developers can change the downloaded file’s default destination in the source before building. Auny LLC’s proprietary AuraLume engine and its weights stay outside Community. See [licensing and privacy](NOTICE.md).

![](docs/readme/divider.svg)

<a id="faq"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-06-light.svg"><img src="docs/readme/section-06.svg" alt="06 / FAQ" width="550" height="40"></picture>

### Can I use Community without an API key?

Yes. Open the standalone HTML file and edit offline.

### Does 4K resize run a neural model?

- **4K resize** uses browser interpolation.
- **Grade + Fast 4K** and **Grade + Quality 4K** use an online neural processor when available.

### Does choosing an image upload it?

- Opening, editing and choosing **Save PNG** keep the photo on your device.
- Only **Send pixels & save PNG** sends the edited pixels to a service.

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
2. Run `npm test` and `npm run test:browser`.
3. Include your results in a pull request.
4. If you are an outside contributor, read [CLA.md](CLA.md) and check the agreement in your own pull request if you agree.

For agents, start with [llms.txt](llms.txt) and [AGENTS.md](AGENTS.md). The headless test command is `npm test`.

Read the [build plan](docs/BUILD.md), [release checklist](RELEASING.md), [changelog](CHANGELOG.md) and [private reporting guide](SECURITY.md).

![](docs/readme/divider.svg)

<a id="credits"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-08-light.svg"><img src="docs/readme/section-08.svg" alt="08 / Credits" width="550" height="40"></picture>

Created by [Auny](https://github.com/aunysillyme) at Auny LLC. See [credits](CREDITS.md) and [source notes](docs/PROVENANCE.md).

The Community editor and client code are under the [MIT License](LICENSE). The [notice](NOTICE.md) explains the separate rights for AuraLume, branding and user images.
