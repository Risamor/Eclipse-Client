const auth = require('../../lib/auth-server');
const { verifyDiscordAccessToken } = require('../../lib/discord-auth');

module.exports = async function handler(req, res) {
  if (auth.cors(req, res)) return;
  if (req.method !== 'POST') return auth.send(res, 405, { error: 'Método no permitido.' });
  if (!auth.validBody(req, res)) return;
  try {
    const user = await auth.requireSession(req);
    if (!user) return auth.send(res, 401, { error: 'Inicia sesión con Eclipse antes de vincular Discord.' });
    const discordId = await verifyDiscordAccessToken(req.body.accessToken);
    if (!discordId) return auth.send(res, 401, { error: 'Discord no pudo verificar esta cuenta.' });
    const current = await auth.sql()`
      SELECT provider_user_id FROM eclipse_auth_identities
      WHERE user_id = ${user.id} AND provider = 'discord' LIMIT 1
    `;
    if (current[0] && current[0].provider_user_id !== discordId) {
      return auth.send(res, 409, { error: 'Esta cuenta Eclipse ya tiene otro Discord vinculado.' });
    }
    const owner = await auth.sql()`
      SELECT user_id FROM eclipse_auth_identities
      WHERE provider = 'discord' AND provider_user_id = ${discordId} LIMIT 1
    `;
    if (owner[0] && owner[0].user_id !== user.id) {
      return auth.send(res, 409, { error: 'Este Discord ya está vinculado a otra cuenta Eclipse.' });
    }
    await auth.sql()`
      INSERT INTO eclipse_auth_identities (user_id, provider, provider_user_id)
      VALUES (${user.id}, 'discord', ${discordId})
      ON CONFLICT (user_id, provider) DO NOTHING
    `;
    return auth.send(res, 200, { linked: true, provider: 'discord' });
  } catch (error) {
    if (error?.message === 'DISCORD_PROVIDER_UNAVAILABLE') return auth.send(res, 502, { error: 'Discord no respondió. Inténtalo otra vez.' });
    if (error?.code === '23505') return auth.send(res, 409, { error: 'Este Discord ya está vinculado a otra cuenta Eclipse.' });
    return auth.handleError(res, error);
  }
};

