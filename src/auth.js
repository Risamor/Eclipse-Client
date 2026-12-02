const $ = (selector) => document.querySelector(selector);
let mode = 'login';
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
  $('#auth-message').textContent = 'El servicio seguro de cuentas todavía no está conectado. No escribas una contraseña real aquí.';
}
function toggleVisibility(selector) {
  const input = $(selector);
  input.type = input.type === 'password' ? 'text' : 'password';
}
$('#login-tab').addEventListener('click', () => setMode('login'));
$('#register-tab').addEventListener('click', () => setMode('register'));
$('#toggle-password').addEventListener('click', () => toggleVisibility('#password'));
$('#toggle-confirm').addEventListener('click', () => toggleVisibility('#confirm-password'));
$('#account-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (mode === 'register' && $('#password').value !== $('#confirm-password').value) {
    $('#auth-message').textContent = 'Las contraseñas no coinciden.';
    return;
  }
  $('#auth-message').textContent = 'El servicio de cuentas aún no está configurado; no se guardó ningún dato.';
});
$('#microsoft-signin').addEventListener('click', () => {
  $('#auth-message').textContent = 'El acceso con Microsoft se activará cuando configuremos OAuth. Si tu cuenta ya está vinculada, abrirá el mismo perfil Eclipse.';
});
$('#discord-link').addEventListener('click', () => {
  $('#auth-message').textContent = 'Primero inicia sesión o crea tu cuenta Eclipse. Luego podrás vincular Discord desde Ajustes, sin crear otro perfil.';
});

