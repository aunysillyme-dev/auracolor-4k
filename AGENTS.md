# Working on AuraColor 4K

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [the build plan](docs/BUILD.md). Work from source and keep generated files out of commits.

- Edit the TypeScript under `src/`. The editor displays the image, and `src/core.ts` handles pixel operations, dimensions and plugins. The bundler in `scripts/` assembles the HTML and computes the script hash.
- Keep Community offline, with no runtime dependencies or persisted photo data. Preserve alpha, aspect ratio and the original pixel buffer. Test using the demo or synthetic pixels.
- Keep the optional connected client separate. Require an explicit action before sending pixels to the same origin. Verify that a failed request leaves local editing and export usable. Exclude private engine source, models, credentials and real uploads.
- Use Node.js 22.14 or newer. Run `npm ci --ignore-scripts` and `npm test`. Run `npm run test:browser` with sandboxed Chromium on an appropriate test machine. Set `CHROMIUM` to override `/usr/bin/chromium`.
- Report changed behavior, checks run, failures and any untested paths. Follow [SECURITY.md](SECURITY.md) for sensitive reports. Leave the CLA checkbox for the contributing person.
- Follow [RELEASING.md](RELEASING.md) for approved releases. Keep repository visibility, publication and website deployment separate from routine development.
