#!/usr/bin/env node
/* Enable the Tauri auto-updater in the packaging/tauri project. Only run by CI
 * when the TAURI signing secrets are set; the default build leaves these files
 * untouched (so it always builds), and this turns the updater on for signed
 * release builds that publish an update manifest.
 *
 *   node build/tauri-updater.js <pubkey> <endpointUrl>
 *
 * - adds the tauri-plugin-updater dependency to src-tauri/Cargo.toml
 * - registers the plugin in src-tauri/src/lib.rs
 * - writes plugins.updater {endpoints,pubkey} + bundle.createUpdaterArtifacts in
 *   src-tauri/tauri.conf.json
 */
const fs = require("fs");
const path = require("path");
const pubkey = process.argv[2];
const endpoint = process.argv[3];
if (!pubkey || !endpoint) { console.error("usage: node build/tauri-updater.js <pubkey> <endpointUrl>"); process.exit(1); }

const base = path.resolve(__dirname, "..", "packaging", "tauri", "src-tauri");

// 1) Cargo.toml dependency
const cargo = path.join(base, "Cargo.toml");
let c = fs.readFileSync(cargo, "utf8");
if (!c.includes("tauri-plugin-updater")) {
  c = c.replace(/\[dependencies\]/, '[dependencies]\ntauri-plugin-updater = "2"');
  fs.writeFileSync(cargo, c);
  console.log("Cargo.toml: added tauri-plugin-updater");
}

// 2) register the plugin in lib.rs
const lib = path.join(base, "src", "lib.rs");
let l = fs.readFileSync(lib, "utf8");
if (!l.includes("tauri_plugin_updater")) {
  l = l.replace(/tauri::Builder::default\(\)/, 'tauri::Builder::default()\n        .plugin(tauri_plugin_updater::Builder::new().build())');
  l = l.replace('backup_clear_folder, backup_save]', 'backup_clear_folder, backup_save, sp_update_check, sp_update_install]');
  l += `
#[tauri::command]
async fn sp_update_check(app: tauri::AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let updater = app.updater().map_err(message)?;
    let update = updater.check().await.map_err(message)?;
    Ok(update.map(|u| u.version))
}
#[tauri::command]
async fn sp_update_install(app: tauri::AppHandle) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;
    let updater = app.updater().map_err(message)?;
    let update = updater.check().await.map_err(message)?.ok_or("No newer update available")?;
    update.download_and_install(|_, _| {}, || {}).await.map_err(message)?;
    app.restart();
}
`;
  fs.writeFileSync(lib, l);
  console.log("lib.rs: registered updater plugin");
}

// 3) config
const confP = path.join(base, "tauri.conf.json");
const conf = JSON.parse(fs.readFileSync(confP, "utf8"));
conf.plugins = conf.plugins || {};
conf.plugins.updater = { endpoints: [endpoint], pubkey: pubkey };
conf.bundle = conf.bundle || {};
conf.bundle.createUpdaterArtifacts = true;
fs.writeFileSync(confP, JSON.stringify(conf, null, 2));
console.log("tauri.conf.json: updater endpoints + pubkey + createUpdaterArtifacts set");
