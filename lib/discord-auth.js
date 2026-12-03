const DISCORD_CLIENT_ID = '1577816923071058004';

async function verifyDiscordAccessToken(accessToken) {
  if (typeof accessToken !== 'string' || accessToken.length < 10 || accessToken.length > 4096) return null;
  let response;
  try {
    response = await fetch('https://discord.com/api/v10/oauth2/@me', {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error('DISCORD_PROVIDER_UNAVAILABLE');
  }
  if (!response.ok) return null;
  const authorization = await response.json().catch(() => null);
  const profile = authorization?.user;
  if (authorization?.application?.id !== DISCORD_CLIENT_ID || !authorization?.scopes?.includes('identify')) return null;
  if (!profile || typeof profile.id !== 'string' || !/^\d{15,22}$/.test(profile.id)) return null;
  return profile.id;
}

module.exports = { verifyDiscordAccessToken };

