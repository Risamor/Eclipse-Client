const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { createHash, randomBytes } = require('node:crypto');
const { apiBaseUrl, discordClientId, discordRedirectUri } = require('./config');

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
  await fs.writeFile(SESSION_FILE(), safeStorage.encryptString(token));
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
    if (result.sessionToken) await requestApi('/api/auth/logout', { method: 'POST', token: result.sessionToken }).catch(() => {});
    throw error;
  }
  return { user: result.user };
}

function awaitDiscordCode() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const redirect = new URL(discordRedirectUri);

  return new Promise((resolve, reject) => {
    let settled = false;
    let timeout;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (server.listening) server.close();
      if (error) reject(error);
      else resolve({ ...result, verifier });
    };
    const server = http.createServer((req, res) => {
      const callback = new URL(req.url, discordRedirectUri);
      if (req.method !== 'GET' || callback.pathname !== redirect.pathname) {
        res.writeHead(404).end();
        return;
      }
      const returnedState = callback.searchParams.get('state');
      const issuer = callback.searchParams.get('iss');
      const code = callback.searchParams.get('code');
      const providerError = callback.searchParams.get('error');
      if (returnedState !== state || issuer !== 'https://discord.com') {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }).end('La verificación de Discord no coincidió. Vuelve al launcher.');
        finish(new Error('No se pudo verificar la respuesta de Discord.'));
        return;
      }
      if (providerError || !code) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end('<!doctype html><meta charset="utf-8"><title>Eclipse Client</title><p>Autorización cancelada. Puedes volver a Eclipse Client.</p><script>history.replaceState(null,"",location.pathname)</script>');
        finish(new Error('Autorización de Discord cancelada.'));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).end('<!doctype html><meta charset="utf-8"><title>Eclipse Client</title><p>Discord conectado. Puedes volver a Eclipse Client.</p><script>history.replaceState(null,"",location.pathname)</script>');
      finish(null, { code });
    });
    timeout = setTimeout(() => finish(new Error('Se agotó el tiempo para iniciar sesión con Discord.')), 3 * 60 * 1000);
    server.on('error', () => finish(new Error('No se pudo abrir el retorno local de Discord. Cierra otras ventanas del launcher e inténtalo otra vez.')));
    server.listen(Number(redirect.port), '127.0.0.1', async () => {
      const authorize = new URL('https://discord.com/oauth2/authorize');
      authorize.search = new URLSearchParams({
        client_id: discordClientId,
        response_type: 'code',
        redirect_uri: discordRedirectUri,
        scope: 'identify',
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256',
      }).toString();
      try {
        await shell.openExternal(authorize.toString());
      } catch {
        finish(new Error('No se pudo abrir Discord en el navegador.'));
      }
    });
  });
}

async function discordAccessToken() {
  const { code, verifier } = await awaitDiscordCode();
  const form = new URLSearchParams({
    client_id: discordClientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: discordRedirectUri,
    code_verifier: verifier,
  });
  let response;
  try {
    response = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: form,
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error('No se pudo completar el acceso con Discord.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || typeof data.access_token !== 'string') throw new Error('Discord rechazó el inicio de sesión. Revisa la URI de retorno configurada.');
  return data.access_token;
}

async function saveAuthResponse(result) {
  try {
    await saveSessionToken(result.sessionToken);
  } catch (error) {
    if (result.sessionToken) await requestApi('/api/auth/logout', { method: 'POST', token: result.sessionToken }).catch(() => {});
    throw error;
  }
  return { user: result.user };
}

ipcMain.handle('auth:register', async (_event, credentials) => authenticate('/api/auth/register', credentials));
ipcMain.handle('auth:login', async (_event, credentials) => authenticate('/api/auth/login', credentials));
ipcMain.handle('auth:discord-login', async () => {
  const accessToken = await discordAccessToken();
  const result = await requestApi('/api/auth/discord-login', { method: 'POST', body: { accessToken } });
  return saveAuthResponse(result);
});
ipcMain.handle('auth:discord-link', async () => {
  const token = await readSessionToken();
  if (!token) throw new Error('Primero inicia sesión con tu cuenta Eclipse.');
  const accessToken = await discordAccessToken();
  return requestApi('/api/auth/link-discord', { method: 'POST', body: { accessToken }, token });
});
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


