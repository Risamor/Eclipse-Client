const auth = require('../../lib/auth-server');

module.exports = async function handler(req, res) {
  if (auth.cors(req, res)) return;
  if (req.method !== 'POST') return auth.send(res, 405, { error: 'Método no permitido.' });
  if (!auth.validBody(req, res)) return;
  const credentials = auth.getCredentials(req);
  if (!auth.validCredentials(credentials)) {
    return auth.send(res, 400, { error: 'Usa un usuario de 3 a 24 caracteres (letras, números o _) y una contraseña de 12 a 128 caracteres.' });
  }
  try {
    if (!await auth.checkRateLimit(req, credentials.normalized)) return auth.send(res, 429, { error: 'Demasiados intentos. Espera 15 minutos.' });
    const hash = await auth.passwordRecord(credentials.password);
    const rows = await auth.sql()`
      INSERT INTO eclipse_auth_users (username, username_normalized, password_hash)
      VALUES (${credentials.username}, ${credentials.normalized}, ${hash})
      RETURNING id, username
    `;
    const user = rows[0];
    const sessionToken = await auth.issueSession(user.id);
    return auth.send(res, 201, { user: { id: user.id, username: user.username }, sessionToken, expiresIn: 30 * 24 * 60 * 60 });
  } catch (error) {
    if (error?.code === '23505') return auth.send(res, 409, { error: 'Ese nombre de usuario ya está ocupado.' });
    return auth.handleError(res, error);
  }
};

