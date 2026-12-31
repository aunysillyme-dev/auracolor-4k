# Community build plan

1. **Runs on** desktop and mobile browsers with Canvas 2D and ES2022 support.
2. **Already installed** End users need a browser. Contributors need Node.js 22.14 or newer and npm.
3. **Install path** Contributors run `npm ci --ignore-scripts` and `npm run build`. Open `dist/AuraColor-4K-Community.html` directly or use **Download editor for offline use** from the hosted editor.
4. **Budgets** Up to 256 KiB for the page, zero runtime packages, zero end-user install steps and no persistent photo storage. On a clean desktop test browser, aim for under 2 seconds to ready and at most 64 MiB of idle JS heap before opening a file. The editor holds one photo of up to 16 megapixels. Close the tab and delete the downloaded file to remove it. Clear site data to remove a cached web copy.
5. **Stack** HTML and CSS with TypeScript. Browser APIs handle file input, color sampling, resizing and PNG encoding. The HTML includes everything needed for local edits and PNG export. The build also produces `dist/sw.js` for offline reloads on `https://auracolor.aunysillyme.com`. Supported browsers can cache the app shell on the first online visit. The cache excludes photos.
6. **Budget tests** The automated checks enforce page size, runtime dependencies, the file limit and a standalone build. A Chromium check measures startup and idle JS heap, blocks network access and exercises the file from disk. See [the release checks](../RELEASING.md).
