# Maintainers

[Auny](https://github.com/aunysillyme) maintains AuraColor 4K for Auny LLC. The [code owners file](.github/CODEOWNERS) routes changes to @aunysillyme.

## Review a change

- Reproduce the reported behavior with the demo or synthetic data. Move security reports to the [private channel](SECURITY.md).
- Check the diff, test evidence and any third-party licenses. Verify the [CLA](CLA.md) check for outside contributions. If the check is unavailable, verify the contributor's own agreement in the pull request before merging.
- Confirm that the same HTML supports offline edits and optional online renders. Check that **Save PNG** stays local and users can continue after an interrupted render.
- Verify the disclosure precedes the send action. Check both destinations against the [v1 interface](docs/API.md). Ensure only the official origin caches the editor and that the cache excludes photos.
- Record the merged change and any user-facing limitations in the changelog. Follow the [release checklist](RELEASING.md) before distributing a build.

Auny decides when to publish a release, change repository visibility or deploy a website. Merging a change leaves those decisions separate.
