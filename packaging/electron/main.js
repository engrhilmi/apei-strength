const { app, BrowserWindow, Menu } = require("electron");
const path = require("path");
function createWindow(){
  const win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 600,
    backgroundColor: "#0b1f4b",
    title: "APEIs Strength Portal",
    icon: path.join(__dirname, "app", "icon-512.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  Menu.setApplicationMenu(null);           // no dev menu in a shipped demo
  win.loadFile(path.join(__dirname, "app", "index.html"));
}
app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
