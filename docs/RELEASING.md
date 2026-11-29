# Releasing Touch GM

1. **Test.** `npm test && npm run lint` must pass. Run [`docs/ipad-checklist.md`](ipad-checklist.md) on an iPad
   against your Foundry v14 + dnd5e world, plus the desktop and safe-mode checks.
2. **Foundry version.** If you tested on a newer Foundry build, update `compatibility.verified` in
   `module.json` (Touch GM shows a reminder on versions newer than this).
3. **Version.** Bump `version` in `module.json` and add a `CHANGELOG.md` entry.
4. **Commit and push** to the GitHub repository's default branch.
5. **Release.** On GitHub: Releases → Draft a new release → tag `v<version>` (e.g. `v0.7.0`) → Publish.
   Don't tick "Set as a pre-release": GitHub's `releases/latest` link (the manifest URL) skips pre-releases,
   so Foundry would get a 404. The `Release` workflow runs the tests, writes the version and the GitHub URLs (manifest, download, issues,
   readme, licence, changelog) into `module.json`, zips the module and attaches `module.json` + `module.zip`.
6. **Check the install.** In Foundry, install from
   `https://github.com/<owner>/<repo>/releases/latest/download/module.json` (or update), and confirm the
   version.
7. **Package listing (optional).** Submit/update the listing on foundryvtt.com with the manifest URL, using
   [`docs/package-listing.md`](package-listing.md).
