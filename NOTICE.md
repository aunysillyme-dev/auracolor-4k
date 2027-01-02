# Licensing, branding and photo privacy

## Browser editors

The [MIT License](LICENSE) covers Auny LLC's browser source for the full studio and compact Community editor, local resize code, plugin interface, code examples, integration clients and accompanying documentation, subject to the [third-party credits](CREDITS.md). Keep the copyright and permission notice with copies or substantial portions.

The build downloads public assets separately. Listing an asset in a manifest or verifying its hash grants no additional rights to use or redistribute artwork, branding, demo images, rendered examples or models. Review the applicable terms before distributing your build. Preserve the [scene licenses and credits](docs/SCENE.md#source-and-credits) with those assets.

## AuraLume and independent services

AuraLume is a proprietary image processor owned by Auny LLC. Its engine implementation, models, fitted parameters, training materials and hosted service are separate. The public code includes the [v1 render clients](docs/API.md) and the Projects browser client. The browser code license grants no rights to the private engine, its weights or hosted services. Service access depends on the operator’s terms, availability and usage limits. Independent hosts can run the local editor alone or supply compatible services on their own origin.

## Names and contributions

The code license grants no trademark rights in Auny, AuraColor 4K, AuraLume or the A mark. Identify independent versions clearly. Do not imply endorsement by Auny LLC.

The [Contributor License Agreement](CLA.md) concerns submitted contributions. You can download, use and modify Community under MIT without signing a contribution agreement.

## Images and accuracy

You retain any rights you hold in your images. Use material you have permission to process.

- **Local editing and Save PNG** keep your image on the device. The studio may cache public editor assets, demo resources and optional scene models. Its offline cache excludes user photos and service responses.
- **Send pixels & save PNG** sends a single full-resolution frame for online processing. The frame can contain sensitive information. The filename and original metadata stay local. The downloaded HTML defaults to `https://auracolor.aunysillyme.dev`. A hosted copy sends to the site you opened. Check the destination and its privacy terms before sending sensitive content.
- **Save project** on a connected studio sends the original file, project name and current settings for storage in your account. The file can include embedded metadata. Saving a project does not store the undo stack. Clearing local browser data leaves cloud projects in the account.

Color corrections are estimates. Interpolation and neural reconstruction can change fine details, including text and facial features. Keep your originals and verify important edits before relying on an export.
