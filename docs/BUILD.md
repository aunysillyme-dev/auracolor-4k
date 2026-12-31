# Community build plan

1. **Runs on** desktop and mobile browsers with Canvas 2D and ES2022 support.
2. **Already installed** End users need a browser. Contributors need Node.js 22.14 or newer and npm.
3. **Install path** Open one self-contained HTML file from a build. Contributors run `npm ci` and `npm run build`.
4. **Budgets** Up to 256 KiB for the page, zero runtime packages, zero end-user install steps, no background service or persistent storage. On a clean desktop test browser, aim for under 2 seconds to ready and at most 64 MiB of idle JS heap before opening a file. The editor holds one photo of up to 16 megapixels. Close the tab and delete the HTML file to remove it.
5. **Stack** HTML and CSS with TypeScript. Browser APIs handle file input, color sampling, resizing and PNG encoding. The build bundles everything needed to run offline.
6. **Budget tests** The automated checks enforce page size, runtime dependencies, the file limit and a standalone build. A Chromium check measures startup and idle JS heap, blocks network access and exercises the file from disk. See [the release checks](../RELEASING.md).
