import crypto from 'crypto';

const sha256 = value => crypto.createHash('sha256').update(value).digest();

// Format: "nama:<sha256 hex>,nama2:<sha256 hex>". Hanya hash yang disimpan di env.
export function parseClientTokens(raw, warn = console.error) {
  const clients = [];
  for (const entry of (raw || '').split(',').map(v => v.trim()).filter(Boolean)) {
    const match = /^([a-z0-9][a-z0-9_-]{0,63}):([0-9a-f]{64})$/i.exec(entry);
    if (match) clients.push({ name: match[1], hash: Buffer.from(match[2], 'hex') });
    else warn('[AUTH] Entri MCP_CLIENT_TOKENS tidak valid diabaikan');
  }
  return clients;
}

export function parseTtlSeconds(raw, fallback = 86400) {
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

// Mengembalikan identitas pemegang token, atau null bila ditolak.
export function createTokenVerifier({ staticToken, clients = [], accessTokens, ttlSeconds, now = Date.now }) {
  const staticHash = staticToken ? sha256(staticToken) : null;
  return token => {
    if (typeof token !== 'string' || !token) return null;
    const session = accessTokens.get(token);
    if (session) {
      if (now() - session.created < ttlSeconds * 1000) return 'oauth';
      accessTokens.delete(token);
      return null;
    }
    const hash = sha256(token);
    if (staticHash && crypto.timingSafeEqual(hash, staticHash)) return 'static';
    const client = clients.find(c => crypto.timingSafeEqual(hash, c.hash));
    return client ? 'client:' + client.name : null;
  };
}
