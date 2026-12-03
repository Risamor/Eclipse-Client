const auth = require('../../lib/auth-server');

module.exports = async function handler(req, res) {
  if (auth.cors(req, res)) return;
  if (req.method !== 'GET') return auth.send(res, 405, { error: 'Método no permitido.' });
  try {
    const user = await auth.requireSession(req);
    if (!user) return auth.send(res, 401, { error: 'La sesión venció. Inicia sesión otra vez.' });
    const identities = await auth.sql()`
      SELECT provider FROM eclipse_auth_identities WHERE user_id = ${user.id}
    `;
    const linked = new Set(identities.map((identity) => identity.provider));
    return auth.send(res, 200, { user: { id: user.id, username: user.username, discordLinked: linked.has('discord'), microsoftLinked: linked.has('microsoft') } });
  } catch (error) {
    return auth.handleError(res, error);
  }
};

