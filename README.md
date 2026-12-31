# AuraColor 4K

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/readme/wordmark-dark.svg"><img src="docs/readme/wordmark-light.svg" alt="AuraColor 4K" width="314" height="36"></picture>

![Node 22.14+](https://img.shields.io/badge/Node-22.14%2B-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=nodedotjs) [![License MIT](https://img.shields.io/badge/License-MIT-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=github)](LICENSE) [![CI Checks](https://img.shields.io/badge/CI-Checks-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=githubactions)](https://github.com/aunysillyme-dev/auracolor-4k/actions/workflows/ci.yml) [![Open in Codespaces](https://img.shields.io/badge/Open%20in-Codespaces-0E1712?style=flat-square&labelColor=0E1712&color=0E1712&logoColor=3DF07A&logo=github)](https://codespaces.new/aunysillyme-dev/auracolor-4k)

**Correct a color cast, compare the change and save a full-resolution or 4K PNG in your browser.**

Community is a single HTML file. You can open it on a plane, edit a photo and export it without creating an account. No photo leaves the tab.

```sh
npm ci --ignore-scripts && npm run build
```

| What you want to do | What to use |
| --- | --- |
| Take the orange cast out of a picture | Sample a white wall with **Neutral** |
| Bring back the dark end of a washed-out image | Choose **Black point** and tap a deep shadow |
| Find out how much a color changed | Point at a pixel and compare its two hex values |
| Check the edit at a glance | Drag **Wipe** or switch between **Original** and **Edited** |
| Make a larger copy | Choose **4K resize** and **Save PNG** |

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
> Copy the finished HTML file to another computer. That computer needs only a browser.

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

| Capability | Community | Connected |
| --- | --- | --- |
| Local corrections, plugins and PNG export | Yes | Yes |
| Standard 4K resize in the browser | Yes | Yes |
| Send an edit to a compatible host | No | Explicit user action |
| Private engine code, weights or service access included | No | No |

```mermaid
flowchart LR
  Photo --> Editor
  Editor -->|Save PNG| Local[Browser export]
  Editor -->|Connected only, user chooses Send| Service[Same-origin processor]
  Service -->|Rendered pixels| PNG[Browser encodes PNG]
```

Build the optional client with `npm run build:connected`. A host can implement the [render interface](docs/API.md). AuraLume is Auny LLC's proprietary implementation. Read the [licensing and privacy notes](NOTICE.md) before integrating a service.

![](docs/readme/divider.svg)

<a id="faq"></a>

## <picture><source media="(prefers-color-scheme: light)" srcset="docs/readme/section-06-light.svg"><img src="docs/readme/section-06.svg" alt="06 / FAQ" width="550" height="40"></picture>

### Can I use Community without an API key?

Yes. Open the standalone HTML file and edit offline.

### Does 4K resize run a neural model?

Community uses browser interpolation. A separately connected processor can supply neural enlargement.

### Does choosing an image upload it?

- Community has network connections disabled.
- Connected sends the edited pixels only when you press **Send pixels & save PNG**.

### Can I keep editing after a failed render?

Yes. The same local controls and **Save PNG** are available.

### How do I remove it?

1. Save any edits you want to keep.
2. Close the tab.
3. Delete the HTML file. Developers can also remove the checkout after saving their work.

There is no background process or application database to remove.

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
