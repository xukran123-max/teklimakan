const { randomUUID } = require('node:crypto');
const { isIP } = require('node:net');
const { adminCookie, readCookie } = require('./admin-session');
const { sealPenalty, openPenalty } = require('./admin-security-token');

const table = 'admin_security_ips';
const penaltyCookie = '__Host-teklimakan_admin_penalty';
const penaltySeconds = 400 * 24 * 60 * 60;
const memory = new Map();

function normalizeIp(input) {
  if (typeof input !== 'string') return '';
  const ip = input.trim();
  if (ip.includes('%')) return '';
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6) return '';
  const canonical = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
  const mapped = /^::ffff:([0-9a-f]+):([0-9a-f]+)$/.exec(canonical);
  if (!mapped) return canonical;
  const high = parseInt(mapped[1], 16);
  const low = parseInt(mapped[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join('.');
}

function databaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
  return url && key ? { url: url.replace(/\/$/, ''), key } : null;
}

async function db(config, query, options = {}) {
  const response = await fetch(`${config.url}/rest/v1/${table}${query}`, {
    ...options,
    signal: AbortSignal.timeout(5000),
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      'Content-Type': 'application/json',
      ...options.headers
    }
  });
  if (!response.ok) throw new Error('Admin security database unavailable');
  return response.json();
}

function hasState(state) {
  return Object.keys(state).length > 0;
}

function makePenaltyCookie(req, ip, state, now) {
  if (!hasState(state)) {
    return readCookie(req, penaltyCookie) ? adminCookie(penaltyCookie, '', 0) : null;
  }
  const token = sealPenalty({ ip, state, expires: now + penaltySeconds * 1000 });
  return token ? adminCookie(penaltyCookie, token, penaltySeconds) : null;
}

// The callback is synchronous and may be retried after a conflicting database write.
async function updateIp(ip, req, update) {
  const config = databaseConfig();
  if (!config) {
    const now = Date.now();
    const token = req && openPenalty(readCookie(req, penaltyCookie));
    const cookieState = token?.ip === ip && token.expires > now ? token.state : {};
    const previous = memory.get(ip);
    const result = update(previous || cookieState, now);
    if (result.next || (!previous && hasState(cookieState))) memory.set(ip, result.next || cookieState);
    return result;
  }

  const filter = `?ip=eq.${encodeURIComponent(ip)}`;
  for (let retry = 0; retry < 10; retry++) {
    const [row] = await db(config, `${filter}&select=revision,state&limit=1`);
    const result = update(row?.state || {}, Date.now());
    if (!result.next) return result;

    const revision = randomUUID();
    const fields = { revision, state: result.next, blocked: result.next.blocked === true };
    const saved = row
      ? await db(config, `${filter}&revision=eq.${row.revision}`, {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(fields)
      })
      : await db(config, '?on_conflict=ip', {
        method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({ ip, ...fields })
      });
    if (saved.length) return result;
  }
  throw new Error('Concurrent admin security updates');
}

async function listBlockedIps() {
  const config = databaseConfig();
  if (!config) return [...memory].filter(([, state]) => state.blocked).map(([ip]) => ip).sort();

  const ips = [];
  let after = '';
  while (true) {
    const rows = await db(config, `?blocked=eq.true&select=ip&order=ip.asc&limit=500${after}`);
    ips.push(...rows.map(row => row.ip));
    if (rows.length < 500) return ips;
    after = `&ip=gt.${encodeURIComponent(rows.at(-1).ip)}`;
  }
}

module.exports = { normalizeIp, makePenaltyCookie, updateIp, listBlockedIps };
