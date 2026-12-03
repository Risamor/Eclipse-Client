const auth = require('../../lib/auth-server');
const { verifyDiscordAccessToken } = require('../../lib/discord-auth');

module.exports = async function handler(req, res) {
  if (auth.cors(req, res)) return;
  if (req.method !== 'POST') return auth.send(res, 405, { error: 'Método no permitido.' });
  if (!auth.validBody(req, res)) return;
  try {
    const accessToken = req.body.accessToken;
    const discordId = await verifyDiscordAccessToken(accessToken);
    if (!discordId) return auth.send(res, 401, { error: 'Discord no pudo verificar esta cuenta.' });
    const links = await auth.sql()`
      SELECT u.id, u.username
      FROM eclipse_auth_identities i
      JOIN eclipse_auth_users u ON u.id = i.user_id
      WHERE i.provider = 'discord' AND i.provider_user_id = ${discordId}
      LIMIT 1
    `;
    if (!links[0]) return auth.send(res, 404, { error: 'Este Discord todavía no está vinculado. Entra con tu cuenta Eclipse y vincúlalo en Ajustes.' });
    const sessionToken = await auth.issueSession(links[0].id);
    return auth.send(res, 200, { user: { id: links[0].id, username: links[0].username }, sessionToken, expiresIn: 30 * 24 * 60 * 60 });
  } catch (error) {
    if (error?.message === 'DISCORD_PROVIDER_UNAVAILABLE') return auth.send(res, 502, { error: 'Discord no respondió. Inténtalo otra vez.' });
    return auth.handleError(res, error);
  }
};

