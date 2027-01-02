# Working on AuraColor 4K

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [the build plan](docs/BUILD.md). Work from source and keep generated files out of commits.

- Edit the full website under `studio/` and the compact HTML under `src/`. Both use the size, timing and response helpers under `src/`. Build scripts live in `scripts/`. Keep the compact editor self-contained with no runtime packages.
- Preserve offline editing, Undo and Redo, local **Save PNG**, alpha, aspect ratio and the original pixel buffer. Test using the demos or synthetic pixels. Keep user images and API responses out of service worker caches.
- The default studio build uses local editing. Preserve the explicit **Send pixels & save PNG** and **Save project** actions for online processing and cloud storage. Keep demos off the renderer. Hosted clients use their own origin. The downloaded file defaults to `https://auracolor.aunysillyme.dev`. A failed request must leave local editing and export usable.
- Keep private engine code, weights, credentials and real uploads outside the repository. Fetch pinned public media and [scene files](docs/SCENE.md) separately and retain the notices.
- Use Node.js 22.14 or newer. Run `npm ci`, `npm test` and `npm run test:browser` with sandboxed Chromium. Set `CHROMIUM` to override `/usr/bin/chromium`. For studio changes, run `npm run fetch:studio`, `npm run build:studio -- --connected` and `npm run test:studio`. For compact integration changes, run `npm run test:connected` against a local development service.
- Report changed behavior, checks run, failures and any untested paths. Follow [SECURITY.md](SECURITY.md) for sensitive reports. Leave the CLA checkbox for the contributing person.
- Follow [RELEASING.md](RELEASING.md) for approved releases. Keep repository visibility, publication and website deployment separate from routine development.
