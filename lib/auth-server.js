const { createHash, createHmac, randomBytes, scrypt: scryptCallback, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { neon } = require('@neondatabase/serverless');

const scrypt = promisify(scryptCallback);
const USERNAME_RE = /^[A-Za-z0-9_]{3,24}$/;
const SESSION_DAYS = 30;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT = 8;
let sqlClient;

function sql() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString || !process.env.RATE_LIMIT_PEPPER) throw new Error('AUTH_BACKEND_NOT_CONFIGURED');
  let parsed;
  try { parsed = new URL(connectionString); } catch { throw new Error('AUTH_DATABASE_URL_INVALID'); }
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || !parsed.hostname || !parsed.pathname || parsed.pathname === '/') {
    throw new Error('AUTH_DATABASE_URL_INVALID');
  }
  if (!sqlClient) sqlClient = neon(connectionString);
  return sqlClient;
}
function send(res, status, body) { res.status(status).json(body); }
function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}
function validBody(req, res) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    send(res, 400, { error: 'Solicitud inválida.' }); return false;
  }
  return true;
}
function getCredentials(req) {
  const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  return { username, normalized: username.toLowerCase(), password };
}
function validCredentials({ username, password }) {
  return USERNAME_RE.test(username) && password.length >= 12 && Buffer.byteLength(password, 'utf8') <= 128;
}
function rateKey(req, normalizedUsername) {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (typeof forwarded === 'string' ? forwarded.split(',')[0] : 'unknown').trim();
  return createHmac('sha256', process.env.RATE_LIMIT_PEPPER).update(`${ip}\n${normalizedUsername}`).digest('hex');
}
async function checkRateLimit(req, normalizedUsername) {
  const key = rateKey(req, normalizedUsername);
  const bucket = Math.floor(Date.now() / RATE_WINDOW_MS);
  const rows = await sql()`
    WITH cleanup AS (
      DELETE FROM eclipse_auth_rate_limits WHERE updated_at < now() - interval '1 day'
    )
    INSERT INTO eclipse_auth_rate_limits (key_hash, window_bucket, attempts, updated_at)
    VALUES (${key}, ${bucket}, 1, now())
    ON CONFLICT (key_hash) DO UPDATE SET
      attempts = CASE WHEN eclipse_auth_rate_limits.window_bucket = EXCLUDED.window_bucket
        THEN eclipse_auth_rate_limits.attempts + 1 ELSE 1 END,
      window_bucket = EXCLUDED.window_bucket,
      updated_at = now()
    RETURNING attempts
  `;
  return Number(rows[0]?.attempts || 0) <= RATE_LIMIT;
}
async function passwordRecord(password) {
  const salt = randomBytes(16);
  const derived = Buffer.from(await scrypt(password, salt, 64, { N: 1 << 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }));
  return `scrypt$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}
async function verifyPassword(password, stored) {
  const parts = typeof stored === 'string' ? stored.split('$') : [];
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1], 'base64url');
  const expected = Buffer.from(parts[2], 'base64url');
  if (salt.length !== 16 || expected.length !== 64) return false;
  const actual = Buffer.from(await scrypt(password, salt, 64, { N: 1 << 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }));
  return timingSafeEqual(actual, expected);
}
async function issueSession(userId) {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  await sql()`
    WITH cleanup AS (
      DELETE FROM eclipse_auth_sessions
      WHERE expires_at < now() OR revoked_at < now() - interval '30 days'
    )
    INSERT INTO eclipse_auth_sessions (token_hash, user_id, expires_at)
    VALUES (${tokenHash}, ${userId}, now() + (${SESSION_DAYS} * interval '1 day'))
  `;
  return token;
}
async function requireSession(req) {
  const match = /^Bearer ([A-Za-z0-9_-]{40,})$/.exec(req.headers.authorization || '');
  if (!match) return null;
  const tokenHash = createHash('sha256').update(match[1]).digest('hex');
  const rows = await sql()`
    SELECT u.id, u.username, s.token_hash
    FROM eclipse_auth_sessions s
    JOIN eclipse_auth_users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash} AND s.revoked_at IS NULL AND s.expires_at > now()
    LIMIT 1
  `;
  return rows[0] || null;
}
function handleError(res, error) {
  const code = error?.code;
  const rawMessage = String(error?.message || '');
  const message = rawMessage.toLowerCase();
  if (error?.message === 'AUTH_BACKEND_NOT_CONFIGURED') return send(res, 503, { error: 'El servicio de cuentas aún no está configurado.' });
  if (error?.message === 'AUTH_DATABASE_URL_INVALID' || message.includes('not a valid url') || message.includes('wrong url scheme') || message.includes('missing user, host or database')) {
    return send(res, 503, { error: 'DATABASE_URL no es válida. En Neon copia la cadena completa desde Connect, con el pooler activado.' });
  }
  if (code === '42P01') return send(res, 503, { error: 'Faltan tablas de cuentas en Neon. Ejecuta database/schema.sql en el SQL Editor.' });
  if (code === '42501') return send(res, 503, { error: 'El rol de DATABASE_URL no tiene permisos suficientes sobre las tablas Eclipse.' });
  if (code === '28P01' || code === '3D000' || message.includes('password authentication failed') || (message.includes('role') && message.includes('does not exist'))) {
    return send(res, 503, { error: 'DATABASE_URL tiene un usuario, contraseña o nombre de base incorrectos. Copia de nuevo la conexión desde Neon.' });
  }
  if (message.includes('timeout') || message.includes('fetch failed') || message.includes('connection refused')) {
    return send(res, 503, { error: 'Neon no respondió. Revisa que el proyecto de base de datos esté activo y vuelve a intentarlo.' });
  }
  const diagnostic = code || error?.name || 'unknown';
  const safeMessage = rawMessage
    .replace(/postgres(?:ql)?:\/\/[^\s)]+/gi, 'postgresql://[URL oculta]')
    .replace(/(password|secret|token)\s*[:=]\s*[^\s,;)]*/gi, '$1=[oculto]')
    .split('\n')[0]
    .slice(0, 200);
  console.error('Eclipse account service error:', diagnostic, safeMessage);
  return send(res, 500, { error: 'No se pudo completar la solicitud. Inténtalo más tarde.' });
}
module.exports = { USERNAME_RE, cors, validBody, getCredentials, validCredentials, checkRateLimit, passwordRecord, verifyPassword, issueSession, requireSession, send, handleError, sql };





