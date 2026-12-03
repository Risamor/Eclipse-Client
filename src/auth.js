const $ = (selector) => document.querySelector(selector);
let mode = 'login';
let busy = false;

function setMode(nextMode) {
  mode = nextMode;
  const isRegister = mode === 'register';
  $('#login-tab').classList.toggle('active', !isRegister);
  $('#register-tab').classList.toggle('active', isRegister);
  $('#mode-kicker').textContent = isRegister ? 'NUEVA CUENTA ECLIPSE' : 'ACCESO AL LAUNCHER';
  $('#mode-title').textContent = isRegister ? 'Crea tu cuenta' : 'Inicia sesión';
  $('#mode-description').textContent = isRegister ? 'Elige un usuario y una contraseña para tu perfil Eclipse.' : 'Entra con tu cuenta Eclipse para continuar.';
  $('#confirm-wrap').hidden = !isRegister;
  $('#confirm-password').required = isRegister;
  $('#password').autocomplete = isRegister ? 'new-password' : 'current-password';
  $('#submit-label').textContent = isRegister ? 'CREAR CUENTA' : 'INICIAR SESIÓN';
  $('#auth-message').textContent = 'Usa tu cuenta Eclipse para entrar al launcher.';
}
function toggleVisibility(selector) {
  const input = $(selector);
  input.type = input.type === 'password' ? 'text' : 'password';
}
function setBusy(value) {
  busy = value;
  $('#submit-button').disabled = value;
  $('#login-tab').disabled = value;
  $('#register-tab').disabled = value;
  $('#microsoft-signin').disabled = value;
  $('#discord-link').disabled = value;
  $('#submit-label').textContent = value ? 'CONECTANDO…' : (mode === 'register' ? 'CREAR CUENTA' : 'INICIAR SESIÓN');
}

$('#login-tab').addEventListener('click', () => setMode('login'));
$('#register-tab').addEventListener('click', () => setMode('register'));
$('#toggle-password').addEventListener('click', () => toggleVisibility('#password'));
$('#toggle-confirm').addEventListener('click', () => toggleVisibility('#confirm-password'));
$('#account-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  const username = $('#username').value.trim();
  const password = $('#password').value;
  if (mode === 'register' && password !== $('#confirm-password').value) {
    $('#auth-message').textContent = 'Las contraseñas no coinciden.';
    return;
  }
  setBusy(true);
  $('#auth-message').textContent = mode === 'register' ? 'Creando tu cuenta Eclipse…' : 'Verificando tu cuenta…';
  try {
    if (mode === 'register') await window.eclipse.auth.register({ username, password });
    else await window.eclipse.auth.login({ username, password });
    window.location.replace('index.html');
  } catch (error) {
    $('#auth-message').textContent = error.message || 'No se pudo conectar con el servicio de cuentas.';
  } finally {
    setBusy(false);
  }
});
$('#microsoft-signin').addEventListener('click', () => {
  $('#auth-message').textContent = 'El acceso con Microsoft se conectará después, junto con la verificación de Minecraft Java.';
});
$('#discord-link').addEventListener('click', async () => {
  if (busy) return;
  setBusy(true);
  $('#auth-message').textContent = 'Abriendo Discord en el navegador…';
  try {
    await window.eclipse.auth.discordLogin();
    window.location.replace('index.html');
  } catch (error) {
    $('#auth-message').textContent = error.message || 'No se pudo iniciar sesión con Discord.';
  } finally {
    setBusy(false);
  }
});

(async () => {
  try {
    const user = await window.eclipse.auth.getCurrentUser();
    if (user) window.location.replace('index.html');
  } catch (error) {
    $('#auth-message').textContent = error.message || 'No se pudo conectar con el servicio de cuentas.';
  }
})();

