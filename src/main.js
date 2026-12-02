const { app, BrowserWindow, ipcMain, safeStorage } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { apiBaseUrl } = require('./config');

const SESSION_FILE = () => path.join(app.getPath('userData'), 'account-session.dat');

async function readSessionToken() {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Este equipo no permite guardar la sesión de forma segura.');
  try {
    const encrypted = await fs.readFile(SESSION_FILE());
    const token = safeStorage.decryptString(encrypted);
    return /^[A-Za-z0-9_-]{40,}$/.test(token) ? token : null;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    await fs.rm(SESSION_FILE(), { force: true }).catch(() => {});
    if (error.message?.includes('forma segura')) throw error;
    return null;
  }
}

async function saveSessionToken(token) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Este equipo no permite guardar la sesión de forma segura.');
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{40,}$/.test(token)) throw new Error('El servidor devolvió una sesión inválida.');
  await fs.mkdir(app.getPath('userData'), { recursive: true });
  const encrypted = safeStorage.encryptString(token);
  await fs.writeFile(SESSION_FILE(), encrypted);
}

async function clearSessionToken() {
  await fs.rm(SESSION_FILE(), { force: true });
}

async function requestApi(pathname, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(`${apiBaseUrl}${pathname}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error('No se pudo conectar con Eclipse. Revisa tu conexión e inténtalo otra vez.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `El servidor respondió con error (${response.status}).`);
  return payload;
}

async function authenticate(endpoint, credentials) {
  const username = typeof credentials?.username === 'string' ? credentials.username : '';
  const password = typeof credentials?.password === 'string' ? credentials.password : '';
  const result = await requestApi(endpoint, { method: 'POST', body: { username, password } });
  try {
    await saveSessionToken(result.sessionToken);
  } catch (error) {
    if (result.sessionToken) {
      await requestApi('/api/auth/logout', { method: 'POST', token: result.sessionToken }).catch(() => {});
    }
    throw error;
  }
  return { user: result.user };
}

ipcMain.handle('auth:register', async (_event, credentials) => authenticate('/api/auth/register', credentials));
ipcMain.handle('auth:login', async (_event, credentials) => authenticate('/api/auth/login', credentials));
ipcMain.handle('auth:current-user', async () => {
  const token = await readSessionToken();
  if (!token) return null;
  try {
    const result = await requestApi('/api/auth/me', { token });
    return result.user || null;
  } catch (error) {
    if (error.message.includes('sesión venció')) {
      await clearSessionToken();
      return null;
    }
    throw error;
  }
});
ipcMain.handle('auth:logout', async () => {
  const token = await readSessionToken().catch(() => null);
  try {
    if (token) await requestApi('/api/auth/logout', { method: 'POST', token });
  } finally {
    await clearSessionToken();
  }
  return { ok: true };
});

function createWindow() {
  const window = new BrowserWindow({
    width: 1180,
    height: 740,
    minWidth: 900,
    minHeight: 600,
    title: 'Eclipse Client',
    icon: path.join(__dirname, 'assets/eclipse-icon-source.png'),
    backgroundColor: '#090b12',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.loadFile(path.join(__dirname, 'auth.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

