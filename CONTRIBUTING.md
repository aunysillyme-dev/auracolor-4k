# Contributing to AuraColor 4K

A good first change is a test for a color sample, a keyboard interaction or a PNG export. Use the bundled Stillwater demo or a small image made from synthetic pixels. Please keep personal photos, file paths and credentials out of issues, fixtures and screenshots.

Read the [code of conduct](CODE_OF_CONDUCT.md). For a suspected security or privacy problem, follow [private reporting](SECURITY.md).

## Run the editor

Use Node.js 22.14 or later and npm. From a clean checkout, run `npm ci`. To work on the website, fetch the pinned public resources once, build and serve at the site root.

```sh
npm run fetch:studio
npm run build:studio
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/studio
```

Open [the local site](http://127.0.0.1:8000/) and choose **Try demo**. To work only on the compact editor, skip the studio steps. Run `npm run build` and open `dist/AuraColor-4K-Community.html` directly in your browser.

## Make a change

1. Start a branch from `main`. Describe one behavior you want to change.
2. Edit `studio/` for the full website or `src/` for the compact editor and shared helpers. Add a test under `tests/`. For a color change, include the input RGBA bytes and expected output. For a control, include a keyboard check.
3. Run the [checks for your build](docs/BUILD.md#verification). Studio checks use `npm run build:studio -- --connected` followed by `npm run test:studio`. Run browser tests as a regular user with sandboxed Chromium.
4. Check the [build budgets](docs/BUILD.md). Keep generated HTML, local previews and build folders out of the pull request.

## Keep local and online processing separate

The compact editor uses browser APIs and has zero runtime packages. Plugins are trusted source compiled into the page. Keep them synchronous and preserve transparency. The Monochrome plugin in [src/core.ts](src/core.ts) shows the interface.

- Opening a file, editing and **Save PNG** must work offline. Keep user photos and API responses out of the offline cache. Use local export or saved examples for demos.
- **Send pixels & save PNG** sends one frame. **Save project** sends the original file, name and current settings. Keep the destination and data clear before either action. A hosted editor uses its own origin. The downloaded file defaults to `https://auracolor.aunysillyme.dev`.
- Exercise the [v1 interface](docs/API.md) with synthetic data and a mock response. For integration testing, start the local development service with the built HTML and run `npm run test:connected` from this checkout. A failed request must leave local editing and export usable.
- Keep proprietary engine code, parameters, weights and service credentials out of this repository.

## Open a pull request

Include steps to reproduce the change, the result you observed and the checks you ran. Name any third-party material and link its license. A small before-and-after example using the demo is welcome.

Outside contributors should read the [Contributor License Agreement](CLA.md) and, if they agree, check the box in their own pull request description. The agreement covers later updates on that pull request. The automated check skips owners, organization members, collaborators and bots. Never check the box for another person.
