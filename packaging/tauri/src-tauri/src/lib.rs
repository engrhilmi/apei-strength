// Desktop backup destination is explicit, local and restricted to backup filenames.
use serde::Serialize;
use std::{fs, io::Write, path::PathBuf};
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;
fn message(e: impl std::fmt::Display) -> String { e.to_string() }
fn config_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(message)?.join("sp-backup-folder.json"))
}
#[tauri::command]
fn backup_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    match fs::read_to_string(config_file(&app)?) {
        Ok(s) => serde_json::from_str(&s).map_err(message),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(message(e)),
    }
}
#[tauri::command]
async fn backup_choose_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let Some(folder) = app.dialog().file().blocking_pick_folder() else { return Ok(None); };
    let p = folder.as_path().ok_or("Choose a local filesystem folder")?.canonicalize().map_err(message)?;
    if !p.is_dir() { return Err("Not a folder".into()); }
    let path = p.to_str().ok_or("Unsupported folder path")?.to_owned();
    let cfg = config_file(&app)?;
    fs::create_dir_all(cfg.parent().ok_or("Invalid configuration path")?).map_err(message)?;
    fs::write(cfg, serde_json::to_vec(&path).map_err(message)?).map_err(message)?;
    Ok(Some(path))
}
#[tauri::command]
fn backup_clear_folder(app: tauri::AppHandle) -> Result<(), String> {
    match fs::remove_file(config_file(&app)?) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(message(e)),
    }
}
#[derive(Serialize)]
struct Saved { path: String, size: usize }
#[tauri::command]
async fn backup_save(app: tauri::AppHandle, name: String, contents: String) -> Result<Saved, String> {
    if !name.starts_with("APEIs_COMPLETE_backup_") || !name.ends_with(".json") || name.len() > 120
       || !name.bytes().all(|b| b.is_ascii_alphanumeric() || b"_-. ".contains(&b)) {
        return Err("Invalid backup filename".into());
    }
    let folder = backup_folder(app)?.ok_or("No preferred backup folder")?;
    let dest = PathBuf::from(folder).join(&name);
    let mut file = fs::OpenOptions::new().write(true).create_new(true).open(&dest).map_err(message)?;
    let write = file.write_all(contents.as_bytes()).and_then(|_| file.sync_all());
    drop(file);
    if let Err(e) = write { let _ = fs::remove_file(&dest); return Err(message(e)); }
    match fs::read(&dest) {
        Ok(bytes) if bytes == contents.as_bytes() => Ok(Saved{path: dest.to_string_lossy().into_owned(),size:bytes.len()}),
        _ => { let _ = fs::remove_file(&dest); Err("Saved backup failed read-back verification".into()) }
    }
}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![backup_folder, backup_choose_folder, backup_clear_folder, backup_save])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
