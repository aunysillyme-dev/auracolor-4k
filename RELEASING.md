# Releasing AuraColor 4K Community

One build produces `dist/AuraColor-4K-Community.html` and `dist/sw.js`. The HTML works by itself. The official website also uses the service worker for offline reloads. Build from a reviewed commit in a clean checkout. Auny decides whether and where it ships.

## Verify the candidate

1. Match the version in `package.json` and `package-lock.json` to the changelog. Record the commit, Node.js version and browser version.
2. On a clean test machine with Node.js 22.14 or newer and sandboxed Chromium, run the checks below as a regular user. Set `CHROMIUM` if Chromium lives somewhere other than `/usr/bin/chromium`.

```sh
npm ci --ignore-scripts
npm test
npm run test:browser
```

3. Review page size, startup time and idle heap against the [build plan](docs/BUILD.md). Confirm the browser run opens Community from disk without network access and downloads PNGs with the expected pixel values, transparency and dimensions.
4. Disconnect the network and open `dist/AuraColor-4K-Community.html` directly. Try the divider with the arrow keys, change a slider and reset. Check **About** for the license. Verify the page offers local export without a service.
5. Select **Download editor for offline use**. Reopen the downloaded copy without a connection and verify that you can edit and save the demo.
6. Start the local development service with the built HTML. Run `npm run test:connected` from this checkout. Verify that a failed render leaves local export usable. Use synthetic data for all submission checks.
7. Verify the [v1 destination](docs/API.md) for both contexts. The downloaded file defaults to `https://auracolor.aunysillyme.com`. A hosted copy sends to its own origin. Confirm there is no automatic pixel transfer.
8. Inspect both files for credentials, private engine assets and external dependencies. Resolve failures before distribution. Record the SHA-256 digests.

```sh
shasum -a 256 dist/AuraColor-4K-Community.html dist/sw.js
```

## Distribute an approved build

1. Tag the reviewed commit with the approved version.
2. Attach `dist/AuraColor-4K-Community.html` for users to download. Provide its digest, test results, changes and known limits.
3. Download the attachment, verify its digest and reopen it offline.

Website deployment, npm publication and visibility changes are separate decisions. For an approved website deployment, serve the same HTML with the matching `sw.js`. On `https://auracolor.aunysillyme.com`, check a first online visit and an offline reload in a supported browser. Confirm that the service worker caches only the app shell and that independent origins skip registration.

## Recover from a bad build

Pause distribution of the affected version. Identify the last verified digest, test the earlier file offline and point users to that version. Keep the original tag unchanged. Ship a correction under a new version after rerunning the checks. For a privacy incident, follow [SECURITY.md](SECURITY.md).
