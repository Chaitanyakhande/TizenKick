# TizenKick

TizenKick is a remote-first TizenBrew module for `https://kick.com/`.

## Install

1. Open TizenBrew on the TV.
2. Add this folder as a local/GitHub module, or publish/install it as the npm package name `tizenkick`.
3. Launch `TizenKick` from the TizenBrew modules list.

## Notes

- This is not Kick's native Android TV app. It is a TizenBrew web module that makes Kick's website more TV-friendly.
- Arrow keys move the visible cursor, OK clicks, Back goes back, Play/Pause controls the video, Red toggles fullscreen, and Yellow toggles a cleaner watch view.
- Blocking and overlay cleanup are best-effort and intentionally light to avoid TV lag.

## Package Shape

TizenBrew reads the module metadata from `package.json`:

- `packageType`: `mods`
- `appName`: `TizenKick`
- `websiteURL`: `https://kick.com/`
- `main`: `src/tizenkick.js`
