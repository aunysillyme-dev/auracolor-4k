# Maintainers

[Auny](https://github.com/aunysillyme) maintains AuraColor 4K for Auny LLC. The [code owners file](.github/CODEOWNERS) routes changes to @aunysillyme.

## Review a change

- Reproduce the reported behavior with the demo or synthetic data. Move security reports to the [private channel](SECURITY.md).
- Check the diff, test evidence and any third-party licenses. Verify the [CLA](CLA.md) check for outside contributions. If the check is unavailable, verify the contributor's own agreement in the pull request before merging.
- Check the full website and the portable HTML. Verify local editing, Undo and Redo, demo exports without render requests, and **Save PNG** after an interrupted request.
- Verify the disclosure precedes the send action. Check destinations against the [v1 interface](docs/API.md). Distinguish original-file project storage from one-frame renders. Confirm the offline caches exclude user photos and API responses.
- Record the merged change and any user-facing limitations in the changelog. Follow the [release checklist](RELEASING.md) before distributing a build.

Auny decides when to publish a release, change repository visibility or deploy a website. Merging a change leaves those decisions separate.
