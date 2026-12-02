const { createHash } = require('node:crypto');
const auth = require('../../lib/auth-server');

module.exports = async function handler(req, res) {
  if (auth.cors(req, res)) return;
  if (req.method !== 'POST') return auth.send(res, 405, { error: 'Método no permitido.' });
  try {
    const match = /^Bearer ([A-Za-z0-9_-]{40,})$/.exec(req.headers.authorization || '');
    if (!match) return auth.send(res, 204, {});
    const tokenHash = createHash('sha256').update(match[1]).digest('hex');
    await auth.sql()`
      UPDATE eclipse_auth_sessions SET revoked_at = now()
      WHERE token_hash = ${tokenHash} AND revoked_at IS NULL
    `;
    return auth.send(res, 204, {});
  } catch (error) {
    return auth.handleError(res, error);
  }
};

