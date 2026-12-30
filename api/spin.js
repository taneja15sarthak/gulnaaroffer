// Picks the prize on the server and records it, so a result can't be faked in the browser.
// Needs a Redis store connected in Vercel (either "Redis" or "Upstash for Redis"), plus an OWNER_KEY environment variable.
const crypto = require('crypto');
const { PRIZES, SLICES, ENDS } = require('../wheel.js');
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const REDIS_URL = process.env.REDIS_URL; // what Vercel's own "Redis" option provides
const SPINS = 'gulnaar:spins', DEVICES = 'gulnaar:devices';

let opening = null; // one connection, reused while this function stays warm
function connect() {
  if (!opening) {
    const c = require('redis').createClient({ url: REDIS_URL, socket: { connectTimeout: 5000, reconnectStrategy: n => n > 3 ? new Error('no connection') : 150 * (n + 1) } });
    c.on('error', e => console.error('redis', e.message));
    opening = c.connect().then(() => c);
  }
  return opening;
}
async function direct(cmd) {
  let timer; const mine = connect();
  try {
    return await Promise.race([mine.then(c => c.sendCommand(cmd.map(String))), new Promise((_, no) => { timer = setTimeout(() => no(new Error('store timeout')), 8000); })]);
  } catch (e) { if (opening === mine) opening = null; mine.then(c => c.destroy()).catch(() => {}); throw e; } finally { clearTimeout(timer); }
}
async function redis(...cmd) {
  if (!URL_ || !TOKEN) return direct(cmd);
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || 'store error');
  return j.result;
}
const sha = s => crypto.createHash('sha256').update(s).digest();
const handleOf = v => String(typeof v === 'string' ? v : '').trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, '');
const code = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += A[crypto.randomInt(A.length)]; return 'GUL-' + s; };
async function limited(req, what, max) {
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const k = `gulnaar:limit:${what}:` + sha(ip).toString('hex').slice(0, 24);
  const n = await redis('INCR', k); if (n === 1) await redis('EXPIRE', k, 600); return n > max;
}
const ticket = r => ({ slice: r.slice, prize: r.prize, handle: r.handle, code: r.code, at: r.at });

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!((URL_ && TOKEN) || REDIS_URL) || !process.env.OWNER_KEY) return res.status(503).json({ error: 'not set up' });
  try {
    const key = req.headers['x-owner-key'], b = req.body && typeof req.body === 'object' ? req.body : {};
    if (key !== undefined) { // your sister's page
      if (!crypto.timingSafeEqual(sha(String(key)), sha(encodeURIComponent(process.env.OWNER_KEY)))) {
        const slow = await limited(req, 'key', 20);
        return res.status(slow ? 429 : 401).json({ error: slow ? 'slow down' : 'wrong key' });
      }
      if (req.method === 'POST') {
        const h = handleOf(b.handle), raw = await redis('HGET', SPINS, h);
        if (!raw) return res.status(404).json({ error: 'not found' });
        if (b.action === 'delete') await redis('HDEL', SPINS, h);
        else if (b.action === 'used') await redis('HSET', SPINS, h, JSON.stringify({ ...JSON.parse(raw), used: b.used ? Date.now() : 0 }));
        else return res.status(400).json({ error: 'action' });
      }
      const all = (await redis('HVALS', SPINS)).map(x => JSON.parse(x)).sort((x, y) => y.at - x.at);
      return res.status(200).json({ spins: all });
    }
    if (req.method === 'GET') return res.status(200).json({ ready: true });
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

    const handle = handleOf(b.handle), device = String(b.device || '');
    if (!/^[a-z0-9._]{1,30}$/.test(handle)) return res.status(400).json({ error: 'handle' });
    if (!/^[a-zA-Z0-9-]{16,64}$/.test(device)) return res.status(400).json({ error: 'device' });
    if (await limited(req, 'spin', 60)) return res.status(429).json({ error: 'slow down' });
    const before = await redis('HGET', DEVICES, device);
    if (before) { const old = await redis('HGET', SPINS, before); if (old) return res.status(200).json({ again: true, ...ticket(JSON.parse(old)) }); }
    if (Date.now() >= ENDS) return res.status(410).json({ error: 'over' });
    const slice = crypto.randomInt(SLICES.length), prize = SLICES[slice];
    const row = { handle, slice, prize, label: PRIZES[prize].label, code: PRIZES[prize].win ? code() : '', at: Date.now(), used: 0 };
    // HSETNX only writes if this username has never spun, even when two requests arrive together
    if (!await redis('HSETNX', SPINS, handle, JSON.stringify(row))) return res.status(409).json({ error: 'spun' });
    await redis('HSET', DEVICES, device, handle);
    return res.status(201).json(ticket(row));
  } catch (e) { console.error(e); return res.status(500).json({ error: 'server' }); }
};
