# Tauri build (lean native Windows EXE)

Same single-file HTML app as everything else, but packaged with **Tauri** instead
of Electron. Tauri uses the **WebView2** runtime already built into Windows 10/11
rather than bundling a whole Chromium, so the installer is a **few MB** instead of
~80 MB, and the app starts faster and uses less memory.

- The HTML frontend is staged into `dist/` at build time (demo / full / own), then
  Tauri wraps it. You still edit the one `index.html` and test it in any browser —
  nothing about the authoring workflow changes.
- It's the **default Windows build**: the main **Actions → "Build EXE + APK"**
  workflow builds Windows with Tauri (and Android with Capacitor). Output: an NSIS
  installer + a portable `.exe`.
- `src-tauri/` holds the Rust shell (config, window, icons). You rarely touch it.

Electron (`packaging/electron`) is kept as a fallback but is no longer used by the
build — the Windows download is now Tauri.
