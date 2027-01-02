# Build AuraColor 4K

Use Node.js 22.14 or newer and npm. Run `npm ci` in the repository root. End users need a modern desktop or mobile browser with Canvas 2D and ES2022 support.

## Full website

```sh
npm run fetch:studio
npm run build:studio
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/studio
```

Open [the studio](http://127.0.0.1:8000/) and choose **Try demo**. Python 3 is only a convenient static server. Serve `dist/studio/` at the origin root on localhost or HTTPS so the absolute URLs and service worker work. Stop the development server with Ctrl+C.

- **Public files.** The fetch step downloads the assets listed in [media.json](../studio/media.json) and [scene/assets.json](../studio/scene/assets.json) from `https://auracolor.aunysillyme.dev`. It checks hashes and stores verified files in `build/media/` and `build/scene-assets/`. These include full-size demo PNGs and the [optional scene files](SCENE.md). Rerun it when the pins change. If verification fails, check the revision and source files before updating any digest.
- **Build.** The [studio builder](../scripts/studio.mjs) replaces `dist/studio/`, builds the browser scripts and includes the compact HTML at `/community/`. Reuse the cached downloads for later builds. To use a prepared offline collection with the same relative paths, set `STUDIO_ASSETS` to its root before building.
- **Local use.** The default studio needs no account or backend. It opens several images up to 25 MP each. Scene-aware analysis for a new photo needs the public runtime and model files. The browser requests those parts on demand and can cache them. The offline shell excludes full-size demo downloads, user photos and API responses.

### Connected configuration

```sh
npm run build:studio -- --connected
```

This enables the official website's Projects and render controls. They target the same origin that serves the editor. The flag builds browser code only. Independent operators supply their own compatible services. See [the render contract](API.md) and [the Projects client](../studio/cloud-client.js). To return to local mode, run `npm run build:studio` again without the flag.

## Portable Community HTML

Run `npm run build` and open `dist/AuraColor-4K-Community.html` directly. This path needs no studio asset download or server. It supports one image up to 16 MP, reference sampling, manual adjustments, trusted [plugins](PLUGINS.md), Undo and Redo, and local PNG export. The companion `dist/sw.js` supports the official hosted copy. Keep the HTML alone for use from disk.

The compact build has a 256 KiB page budget and zero runtime packages. On a clean desktop test browser, aim for under two seconds to ready and at most 64 MiB of idle JavaScript heap. The full studio includes additional browser code and media.

## Verification

Run browser checks as an ordinary user with sandboxed Chromium. Set `CHROMIUM` if it is installed outside `/usr/bin/chromium`.

| Check | What to run |
| --- | --- |
| Portable build, pixel operations and page budget | `npm test` |
| Offline HTML, local exports and mocked render requests | `npm run test:browser` |
| Full browser interface after fetching assets | `npm run build:studio -- --connected` then `npm run test:studio` |
| Optional portable client integration | With a compatible local test service at `http://127.0.0.1:4179/`, run `npm run test:connected` |

Use synthetic pixels for submission checks. Keep generated files out of commits. See the [release checklist](../RELEASING.md).
