# Source and build notes

- [The studio](../studio/) contains the browser source for the full AuraColor website. It includes the gallery, local corrections, edit history, preview worker, scene interface and optional Projects and render clients. The [studio builder](../scripts/studio.mjs) assembles them from source.
- The compact editor, TypeScript examples and Stillwater vector illustration were created for Community. Its [bundler](../scripts/bundle.mjs) embeds the artwork, styles, script and license into one HTML file.
- [Media hashes](../studio/media.json) pin the original demos, thumbnails, comparison previews, 4K downloads and brand files. Gallery results are saved examples. The browser loads a preview for comparison and downloads the full PNG on request. [Scene assets](SCENE.md) have a separate inventory and notices.
- The standard resize path uses Canvas 2D interpolation. Browser implementations can produce different pixels.
- Both editors use the [v1 render interface](API.md). The public clients share transport, time budgets and dimension calculations. Proprietary engine code and weights stay on the processor's side.
- The downloaded client defaults to `https://auracolor.aunysillyme.dev` for requested renders. Hosted copies use their own origin. The full studio registers its offline worker in supported secure contexts. The compact editor registers one only on the official origin.
- TypeScript, esbuild and Playwright Core support development. The connected build also bundles the SimpleWebAuthn browser library. See the [lockfile](../package-lock.json) for pinned versions and integrity values.
- The [Contributor License Agreement](../CLA.md) and its check follow [Auny LLC's model-orchestrator contribution policy](https://github.com/aunysillyme/model-orchestrator/blob/06580bd60c958d59f1471e79a254a7d62759811b/CLA.md), adapted from the Apache Software Foundation's Individual Contributor License Agreement 2.2.

See [credits](../CREDITS.md) for the README artwork and [NOTICE.md](../NOTICE.md) for license scope.
