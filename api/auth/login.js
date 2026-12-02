const auth = require('../../lib/auth-server');

module.exports = async function handler(req, res) {
  if (auth.cors(req, res)) return;
  if (req.method !== 'POST') return auth.send(res, 405, { error: 'Método no permitido.' });
  if (!auth.validBody(req, res)) return;
  const credentials = auth.getCredentials(req);
  if (!auth.USERNAME_RE.test(credentials.username) || credentials.password.length < 1 || Buffer.byteLength(credentials.password, 'utf8') > 128) {
    return auth.send(res, 401, { error: 'Usuario o contraseña incorrectos.' });
  }
  try {
    if (!await auth.checkRateLimit(req, credentials.normalized)) return auth.send(res, 429, { error: 'Demasiados intentos. Espera 15 minutos.' });
    const rows = await auth.sql()`
      SELECT id, username, password_hash FROM eclipse_auth_users
      WHERE username_normalized = ${credentials.normalized} LIMIT 1
    `;
    const user = rows[0];
    const dummy = `scrypt$${Buffer.alloc(16).toString('base64url')}$${Buffer.alloc(64).toString('base64url')}`;
    const valid = await auth.verifyPassword(credentials.password, user?.password_hash || dummy);
    if (!user || !valid) return auth.send(res, 401, { error: 'Usuario o contraseña incorrectos.' });
    const sessionToken = await auth.issueSession(user.id);
    return auth.send(res, 200, { user: { id: user.id, username: user.username }, sessionToken, expiresIn: 30 * 24 * 60 * 60 });
  } catch (error) {
    return auth.handleError(res, error);
  }
};



