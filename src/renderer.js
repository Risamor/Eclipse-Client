// Estado del modpack conectado al manifiesto cuando se publique.
const packState = { status: 'unavailable', version: '43.3.0', progress: 0 };
const views = {
  unavailable: { status: 'En preparación', tag: 'PRÓXIMAMENTE', client: 'Integración pendiente', label: 'DESCARGAR MODPACK', icon: '↓', hint: 'La descarga se habilitará al tener una fuente autorizada para sus archivos.', disabled: true },
  'not-installed': { status: 'Listo para instalar', tag: 'NUEVA INSTALACIÓN', client: 'Aún no instalado', label: 'DESCARGAR MODPACK', icon: '↓', hint: 'Descarga inicial de los archivos necesarios.', disabled: false },
  downloading: { status: 'Descargando modpack', tag: 'EN PROGRESO', client: 'Instalando archivos', label: 'DESCARGANDO ' + packState.progress + '%', icon: '↓', hint: 'Puedes dejar esta ventana abierta.', disabled: true },
  ready: { status: 'Listo para jugar', tag: 'ACTUALIZADO', client: 'Todo al día', label: 'JUGAR', icon: '▶', hint: 'Tu modpack está actualizado.', disabled: false },
  'update-available': { status: 'Actualización disponible', tag: 'NUEVA VERSIÓN', client: 'Hay una actualización', label: 'ACTUALIZAR MODPACK', icon: '↻', hint: 'Descargaremos solo los archivos que cambiaron.', disabled: false },
  updating: { status: 'Actualizando modpack', tag: 'EN PROGRESO', client: 'Aplicando actualización', label: 'ACTUALIZANDO ' + packState.progress + '%', icon: '↻', hint: 'Actualizando los archivos modificados.', disabled: true }
};
const $ = (selector) => document.querySelector(selector);
const account = { minecraftLinked: false, discordLinked: false };

(async () => {
  try {
    const user = await window.eclipse.auth.getCurrentUser();
    if (!user) { window.location.replace('auth.html'); return; }
    $('#account-label').textContent = user.username.toUpperCase();
    account.discordLinked = Boolean(user.discordLinked);
    if (account.discordLinked) {
      $('#settings-discord').textContent = 'DISCORD VINCULADO ✓';
      $('#settings-discord').disabled = true;
    }
  } catch {
    window.location.replace('auth.html');
  }
})();
function showMinecraftNotice() {
  $('#notice-kicker').textContent = 'VERIFICACIÓN DE MINECRAFT';
  $('#notice-title').textContent = 'Vincula Microsoft para jugar';
  $('#notice-copy').textContent = 'Tu cuenta Eclipse abre el launcher. Para iniciar Minecraft Java, vincula una cuenta Microsoft con acceso al juego. La contraseña se ingresa en Microsoft, nunca aquí.';
  $('#microsoft-link').hidden = false;
  $('#auth-feedback').textContent = 'El inicio de Microsoft aún no está conectado.';
  $('#auth-notice').hidden = false;
}
function showDiscordNotice() {
  $('#notice-kicker').textContent = 'VINCULAR DISCORD';
  $('#notice-title').textContent = 'Discord irá en tu perfil Eclipse';
  $('#notice-copy').textContent = 'Primero entra a tu cuenta Eclipse. Después podrás vincular Discord; iniciar con cualquiera de los dos métodos abrirá el mismo perfil.';
  $('#microsoft-link').hidden = true;
  $('#auth-feedback').textContent = 'La conexión con Discord todavía no está configurada.';
  $('#auth-notice').hidden = false;
}
function closeNotice() { $('#auth-notice').hidden = true; }
function renderPackState() {
  const view = views[packState.status] || views.unavailable;
  $('#pack-status').textContent = view.status;
  $('#pack-tag').textContent = view.tag;
  $('#client-state').textContent = view.client;
  $('#pack-version').textContent = packState.version || '—';
  $('#settings-pack-version').textContent = packState.version || 'Por definir';
  $('#action-label').textContent = view.label;
  $('#action-icon').textContent = view.icon;
  $('#action-hint').textContent = view.hint;
  $('#main-action').disabled = view.disabled || (packState.status === 'ready' && !account.minecraftLinked);
  if (packState.status === 'ready' && !account.minecraftLinked) $('#action-hint').textContent = 'Vincula Microsoft para jugar.';
}
function switchView(view) {
  const settings = view === 'settings';
  $('#home-view').hidden = settings;
  $('#feature-strip').hidden = settings;
  $('#app-footer').hidden = settings;
  $('#settings-view').hidden = !settings;
}
$('#account-logout').addEventListener('click', async () => {
  $('#account-logout').disabled = true;
  try { await window.eclipse.auth.logout(); } finally { window.location.replace('auth.html'); }
});
$('#settings-open').addEventListener('click', () => switchView($('#settings-view').hidden ? 'settings' : 'home'));
$('#home-open').addEventListener('click', () => switchView('home'));
$('#settings-login').addEventListener('click', showMinecraftNotice);
$('#settings-discord').addEventListener('click', async () => {
  const button = $('#settings-discord');
  if (button.disabled) return;
  button.disabled = true;
  $('#notice-kicker').textContent = 'VINCULAR DISCORD';
  $('#notice-title').textContent = 'Autoriza Discord';
  $('#notice-copy').textContent = 'Se abrirá Discord en tu navegador para confirmar la vinculación con este perfil Eclipse.';
  $('#microsoft-link').hidden = true;
  $('#auth-feedback').textContent = 'Esperando confirmación de Discord…';
  $('#auth-notice').hidden = false;
  try {
    await window.eclipse.auth.linkDiscord();
    account.discordLinked = true;
    button.textContent = 'DISCORD VINCULADO ✓';
    $('#auth-feedback').textContent = 'Discord quedó vinculado a tu perfil Eclipse.';
  } catch (error) {
    $('#auth-feedback').textContent = error.message || 'No se pudo vincular Discord.';
    button.disabled = false;
  }
});
$('#notice-close').addEventListener('click', closeNotice);
$('#auth-notice').addEventListener('click', (event) => { if (event.target.id === 'auth-notice') closeNotice(); });
$('#microsoft-link').addEventListener('click', () => { $('#auth-feedback').textContent = 'El inicio Microsoft se conectará aquí antes de lanzar Minecraft.'; });
$('#main-action').addEventListener('click', showMinecraftNotice);
const ramSlider = $('#ram-slider');
const savedRam = Number(localStorage.getItem('eclipse.ramGb') || 8);
if (savedRam >= 2 && savedRam <= 12) ramSlider.value = String(savedRam);
function updateRam() {
  $('#ram-value').textContent = ramSlider.value + ' GB';
  localStorage.setItem('eclipse.ramGb', ramSlider.value);
}
ramSlider.addEventListener('input', updateRam);
updateRam();
const closeLauncher = $('#close-launcher');
closeLauncher.checked = localStorage.getItem('eclipse.closeLauncher') === 'true';
closeLauncher.addEventListener('change', () => localStorage.setItem('eclipse.closeLauncher', String(closeLauncher.checked)));
const resolution = $('#resolution');
resolution.value = localStorage.getItem('eclipse.resolution') || 'Automática';
resolution.addEventListener('change', () => localStorage.setItem('eclipse.resolution', resolution.value));
renderPackState();





