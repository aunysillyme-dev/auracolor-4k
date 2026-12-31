# Source and build notes

- The editor, the TypeScript examples and the Stillwater vector illustration were created for the Community project. Its history starts with the browser build plan.
- The standard resize path uses Canvas 2D interpolation. Browser implementations can produce different pixels.
- The optional adapter speaks the [render interface](API.md). It has no runtime dependency on another repository.
- TypeScript, esbuild and Playwright Core are development dependencies. See the [lockfile](../package-lock.json) for pinned versions and integrity values. The standalone file includes its MIT notice.
- The [Contributor License Agreement](../CLA.md) and its check follow [Auny LLC's model-orchestrator contribution policy](https://github.com/aunysillyme/model-orchestrator/blob/06580bd60c958d59f1471e79a254a7d62759811b/CLA.md), adapted from the Apache Software Foundation's Individual Contributor License Agreement 2.2.

See [credits](../CREDITS.md) for the README artwork and [NOTICE.md](../NOTICE.md) for license scope.
