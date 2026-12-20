# Tauri build (lean native Windows EXE)

Same single-file HTML app as everything else, but packaged with **Tauri** instead
of Electron. Tauri uses the **WebView2** runtime already built into Windows 10/11
rather than bundling a whole Chromium, so the installer is a **few MB** instead of
~80 MB, and the app starts faster and uses less memory.

- The HTML frontend is staged into `dist/` at build time (demo / full / own), then
  Tauri wraps it. You still edit the one `index.html` and test it in any browser —
  nothing about the authoring workflow changes.
- Build it from **Actions → "Build Windows EXE (Tauri, lean)" → Run workflow**.
  Output: an NSIS installer + a portable `.exe`, published to a `*-tauri-*` release.
- `src-tauri/` holds the Rust shell (config, window, icons). You rarely touch it.

Electron (`packaging/electron`) still exists and still works; Tauri is the leaner
option to migrate the desktop download to once you're happy with it.
