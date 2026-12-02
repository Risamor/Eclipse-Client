const { app, BrowserWindow } = require('electron');
const path = require('node:path');
function createWindow() {
  const window = new BrowserWindow({ width: 1180, height: 740, minWidth: 900, minHeight: 600, title: 'Eclipse Client', icon: path.join(__dirname, 'assets/eclipse-icon-source.png'), backgroundColor: '#090b12', autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false } });
  window.loadFile(path.join(__dirname, 'auth.html'));
}
app.whenReady().then(() => { createWindow(); app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); }); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });



