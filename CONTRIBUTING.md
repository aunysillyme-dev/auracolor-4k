# Contributing to AuraColor 4K

A good first change is a test for a color sample, a keyboard interaction or a PNG export. Use the bundled Stillwater demo or a small image made from synthetic pixels. Please keep personal photos, file paths and credentials out of issues, fixtures and screenshots.

Read the [code of conduct](CODE_OF_CONDUCT.md). For a suspected security or privacy problem, follow [private reporting](SECURITY.md).

## Run the editor

Use Node.js 22.14 or later and npm. From a clean checkout, run these commands.

```sh
npm ci --ignore-scripts
npm run build
```

Open `dist/AuraColor-4K-Community.html` directly in your browser. Move the divider and use **Save PNG**. This file should work with the network disconnected.

## Make a change

1. Start a branch from `main`. Describe one behavior you want to change.
2. Edit `src/` and add a test under `tests/`. For a color change, include the input RGBA bytes and the expected output. For a control, include a keyboard check.
3. Run `npm test`. This builds both variants and runs the automated checks. Then run `npm run test:browser` as a regular user with sandboxed Chromium. Set `CHROMIUM` to the executable path if it differs from `/usr/bin/chromium`.
4. Check the [build budgets](docs/BUILD.md). Keep generated HTML, local previews and build folders out of the pull request.

## Respect the two builds

Community uses browser APIs and has zero runtime packages. Plugins are trusted source compiled into the page. Keep them synchronous and preserve transparency. The Monochrome plugin in [src/core.ts](src/core.ts) shows the interface.

`npm run build:connected` produces a separate client for hosts that provide an authorized same-origin service. Test that interface with synthetic data and a mock response. Make any pixel transfer explicit and user initiated. A failed request must leave local editing and export usable. Keep proprietary code, parameters, weights and service credentials out of this repository.

## Open a pull request

Include steps to reproduce the change, the result you observed and the checks you ran. Name any third-party material and link its license. A small before-and-after example using the demo is welcome.

Outside contributors should read the [Contributor License Agreement](CLA.md) and, if they agree, check the box in their own pull request description. The agreement covers later updates on that pull request. The automated check skips owners, organization members, collaborators and bots. Never check the box for another person.
