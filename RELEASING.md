# Releasing AuraColor 4K

The studio builds into `dist/studio/`. The compact editor builds into `dist/AuraColor-4K-Community.html` with a companion `dist/sw.js`. The HTML works by itself. Build from a reviewed commit in a clean checkout. Auny decides whether and where it ships.

## Verify the candidate

1. Match the version in `package.json` and `package-lock.json` to the changelog. Record the commit, Node.js version and browser version.
2. On a clean test machine with Node.js 22.14 or newer and sandboxed Chromium, run the checks below as a regular user. Set `CHROMIUM` if Chromium lives somewhere other than `/usr/bin/chromium`.

```sh
npm ci
npm test
npm run test:browser
npm run fetch:studio
npm run build:studio -- --connected
npm run test:studio
```

3. Review page size, startup time and idle heap against the [build plan](docs/BUILD.md). Confirm the browser run opens Community from disk without network access and downloads PNGs with the expected pixel values, transparency and dimensions.
4. Disconnect the network and open `dist/AuraColor-4K-Community.html` directly. Try the divider with the arrow keys, change a slider and reset. Check **About** for the license. Verify the page offers local export without a service.
5. Verify all ten studio demos open their originals and offer saved Quality downloads. Check offline reload, per-image history and local export on desktop and phone. Compare the studio's `community/index.html` with the compact output. Verify the [scene files and notices](docs/SCENE.md#verify-a-release).
6. For compact service integration changes, start a compatible local development service with the built HTML. Run `npm run test:connected`. Verify that a failed render leaves local export usable. Use synthetic data for all submission checks.
7. Verify [render destinations and project transfers](docs/API.md). The downloaded file defaults to `https://auracolor.aunysillyme.dev`. A hosted copy sends to its own origin. Confirm there is no automatic pixel transfer.
8. Check the default local studio build separately with `npm run build:studio`. It replaces the connected output. Build the intended configuration again before distribution. Review all output for credentials, proprietary assets and expected license notices. Resolve failures and record the digests.

```sh
shasum -a 256 dist/AuraColor-4K-Community.html dist/sw.js
```

## Distribute an approved build

1. Tag the reviewed commit with the approved version.
2. Attach `dist/AuraColor-4K-Community.html` for users to download. Provide its digest, test results, changes and known limits.
3. Download the attachment, verify its digest and reopen it offline.

Website deployment, npm publication and visibility changes are separate decisions. For an approved website deployment, serve the reviewed studio output at the site root with its matching service worker. Retain the notices and verify [asset rights](NOTICE.md) before distributing media. On `https://auracolor.aunysillyme.dev`, check a first online visit and offline reload. Confirm the service worker excludes user photos, API responses and full demo PNGs from the shell.

## Recover from a bad build

Pause distribution of the affected version. Identify the last verified digest, test the earlier file offline and point users to that version. Keep the original tag unchanged. Ship a correction under a new version after rerunning the checks. For a privacy incident, follow [SECURITY.md](SECURITY.md).
