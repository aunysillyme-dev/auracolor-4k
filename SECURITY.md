# Security and photo privacy

## Report privately

[Open a private security report with the organization](https://github.com/aunysillyme-dev/.github/security/advisories/new). Put `auracolor-4k` in the title. Include the affected version or commit, build variant, browser, operating system, steps and observed impact. Use Stillwater or synthetic pixels to reproduce the behavior. Remove personal photos, credentials and identifying file paths.

Keep sensitive details out of issues, pull requests and public comments. The maintainer reviews reports against the current `main` branch and the latest distributed Community build. Include the version you used even if it is older.

## Know which file you opened

- **Community** runs from one HTML file. Image edits and PNG export work offline. Report any unexpected network request from that file.
- **Connected** can send pixels to its host after you explicitly request processing. Check the host's privacy terms before using it with a sensitive image. Report any transfer that starts without your action.
- **Plugins** run as part of the page and can read image pixels. Review changes to plugins and only run builds from a source you trust.

Keep the original image. Exported colors and resized details are estimates and may differ across browsers.
