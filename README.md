# Touch GM

Run Foundry VTT (v14) as GM from an iPad: touch gestures on the map, Apple Pencil precision,
on-screen Shift/Ctrl/Alt, touch-sized controls, and an iPad performance preset.

Status: early development. Design: `docs/superpowers/specs/2026-11-29-touch-gm-design.md`.

## Install

In Foundry: **Add-on Modules → Install Module**, paste this manifest URL, then **Install**:

    https://github.com/<owner>/<repo>/releases/latest/download/module.json

(Replace `<owner>/<repo>` with the GitHub repository this module is published from.)
Enable **Touch GM** in your world. It turns itself on only on touch devices like an iPad;
desktop browsers see no change. To turn it off on a device: **Configure Settings → Touch GM →
Touch GM on this device → Off (safe mode)**.

## Releasing

Create a GitHub release with a tag like `v0.1.0`. The `Release` workflow runs the tests,
writes the version and URLs into `module.json`, and attaches `module.json` + `module.zip`.

## Development

    npm install
    npm test
    npm run lint

## License

MIT — see `LICENSE`.
