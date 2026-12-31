# Releasing AuraColor 4K Community

A release contains one standalone HTML file. Build it from a reviewed commit in a clean checkout. Auny decides whether and where it ships.

## Verify the candidate

1. Match the version in `package.json` and `package-lock.json` to the changelog. Record the commit, Node.js version and browser version.
2. On a clean test machine with Node.js 22.14 or newer and sandboxed Chromium, run the checks below as a regular user. Set `CHROMIUM` if Chromium lives somewhere other than `/usr/bin/chromium`.

```sh
npm ci --ignore-scripts
npm test
npm run test:browser
```

3. Review page size, startup time and idle heap against the [build plan](docs/BUILD.md). Confirm the browser run opens Community from disk, makes no external requests and downloads PNGs with the expected pixel values, transparency and dimensions.
4. Disconnect the network and open `dist/AuraColor-4K-Community.html` directly. Try the divider with the arrow keys, change a slider and reset. Check **About** for the license. Verify the page offers local export without a service.
5. Inspect the candidate for credentials, private engine assets and external dependencies. Resolve failures before distribution. Record a SHA-256 digest for the exact file you tested.

```sh
shasum -a 256 dist/AuraColor-4K-Community.html
```

## Distribute an approved build

Tag the reviewed commit with the approved version. Attach only `dist/AuraColor-4K-Community.html`. Include the digest, test results, changes and known limits in the release notes. Download the attachment, verify the digest and reopen it offline. The connected build stays separate. This process has no npm publication, visibility change or site deployment.

## Recover from a bad build

Pause distribution of the affected version. Identify the last verified digest, test the earlier file offline and point users to that version. Keep the original tag unchanged. Ship a correction under a new version after rerunning the checks. For a privacy incident, follow [SECURITY.md](SECURITY.md).
