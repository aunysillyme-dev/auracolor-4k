# Working on AuraColor 4K

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [the build plan](docs/BUILD.md). Work from source and keep generated files out of commits.

- Edit the TypeScript under `src/`. The editor displays the image, and `src/core.ts` handles pixel operations, dimensions and plugins. The bundler in `scripts/` assembles the HTML and computes the script hash.
- Keep one self-contained editor with no runtime packages. Preserve offline editing, local **Save PNG**, alpha, aspect ratio and the original pixel buffer. Test using the demo or synthetic pixels.
- The build produces `dist/AuraColor-4K-Community.html` and `dist/sw.js`. Only the official site registers the service worker. Cache the app shell only. Keep images and render responses out of persistent storage.
- Require an explicit **Send pixels & save PNG** action before submitting pixels. A hosted copy uses its own origin. The local file defaults to `https://auracolor.aunysillyme.dev`. Verify that a failed request leaves local editing and export usable. Exclude private engine source, models, credentials and real uploads.
- Use Node.js 22.14 or newer. Run `npm ci --ignore-scripts` and `npm test`. Run `npm run test:browser` with sandboxed Chromium on an appropriate test machine. Set `CHROMIUM` to override `/usr/bin/chromium`. Run `npm run test:connected` against the local development service for integration changes.
- Report changed behavior, checks run, failures and any untested paths. Follow [SECURITY.md](SECURITY.md) for sensitive reports. Leave the CLA checkbox for the contributing person.
- Follow [RELEASING.md](RELEASING.md) for approved releases. Keep repository visibility, publication and website deployment separate from routine development.
