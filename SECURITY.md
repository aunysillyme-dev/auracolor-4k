# Security and photo privacy

## Report privately

[Open a private security report with the organization](https://github.com/aunysillyme-dev/.github/security/advisories/new). Put `auracolor-4k` in the title. Tell us whether you opened a downloaded file or a website. Include the affected version or commit, browser, operating system, steps and observed impact. Use Stillwater or synthetic pixels to reproduce the behavior. Remove personal photos, credentials and identifying file paths.

Keep sensitive details out of issues, pull requests and public comments. The maintainer reviews reports against the current `main` branch and the latest distributed Community build. Include the version you used even if it is older.

## Know which file you opened

- **Local edits** and **Save PNG** keep image pixels in the browser. These features work offline.
- **Online processing** sends a full-resolution frame only when you choose **Send pixels & save PNG**. The image itself may contain private information even though the filename and original metadata stay local.
- **Save project** sends the original file, including any metadata, with its project name and settings to the connected site's account service.
- **Downloaded files** default to `https://auracolor.aunysillyme.dev` for online rendering. A modified build can change that destination. Use a trusted copy.
- **Hosted copies** send to the same origin. Check the host's privacy policy before sending an image. The full studio can cache the editor, public demo files and optional scene assets on HTTPS or localhost. The compact file registers a service worker only on the official origin. Both exclude user photos and render responses from their offline caches.
- **Report** unexpected destinations, image transfers without your action or cached photos through the private channel above.
- **Plugins** run as part of the page and can read image pixels. Review changes to plugins and only run builds from a source you trust.

Keep the original image. Exported colors and resized details are estimates and may differ across browsers.
