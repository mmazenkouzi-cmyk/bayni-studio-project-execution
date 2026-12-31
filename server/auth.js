import crypto from 'node:crypto'; import { all, get, run } from './db.js'; import { bad, HttpError, now } from './util.js'; import { ROLES } from './schema.js';
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex'); const TTL = 30 * 864e5;
const scrypt = (p, s) => new Promise((ok, no) => crypto.scrypt(p, s, 32, { N: 32768, r: 8, p: 1, maxmem: 128 << 20 }, (e, k) => (e ? no(e) : ok(k))));
export async function hash(p) { const s = crypto.randomBytes(16); return `${s.toString('hex')}:${(await scrypt(p, s)).toString('hex')}`; }
async function verify(p, h) { const [s, k] = h.split(':'); return crypto.timingSafeEqual(await scrypt(p, Buffer.from(s, 'hex')), Buffer.from(k, 'hex')); }
const DUMMY = '00000000000000000000000000000000:' + '0'.repeat(64);
export const hasUsers = () => !!get('SELECT 1 FROM users LIMIT 1');
export const pub = (u) => ({ id: u.id, username: u.username, name: u.name, role: u.role, active: u.active });
export async function createUser({ username, name, role, password }) {
  username = String(username || '').trim().toLowerCase(); if (!/^[\p{L}\p{N}._-]{2,40}$/u.test(username)) throw bad('اسم المستخدم: من حرفين لـ٤٠، بلا فراغات');
  if (String(password || '').length < 8) throw bad('كلمة السر لازم تكون ٨ أحرف أو أكتر'); if (String(password).length > 200) throw bad('كلمة السر طويلة جداً'); if (!ROLES[role]) throw bad('دور غير معروف');
  if (get('SELECT 1 FROM users WHERE username=?', username)) throw bad('اسم المستخدم مأخوذ');
  const h = await hash(String(password)); const r = run('INSERT INTO users(username,name,role,pass,created_at) VALUES(?,?,?,?,?)', username, String(name || username).trim().slice(0, 80), role, h, now()); return get('SELECT * FROM users WHERE id=?', Number(r.lastInsertRowid));
}
export async function setPassword(id, p) { if (String(p || '').length < 8) throw bad('كلمة السر لازم تكون ٨ أحرف أو أكتر'); run('UPDATE users SET pass=? WHERE id=?', await hash(String(p)), id); run('DELETE FROM sessions WHERE user_id=?', id); }
const fails = new Map();
export async function login(username, password, ip) {
  const u = String(username || '').trim().toLowerCase().slice(0, 40), t = Date.now(); const keys = [`u:${u}|${ip}`, `ip:${ip}`];
  for (const [k, lim] of [[keys[0], 6], [keys[1], 30]]) { const f = fails.get(k); if (f && f.t > t && f.n >= lim) throw new HttpError(429, 'محاولات كتيرة. جرّب بعد ربع ساعة.'); }
  const row = get('SELECT * FROM users WHERE username=? AND active=1', u); const ok = await verify(String(password || '').slice(0, 200), row?.pass || DUMMY);
  if (!row || !ok) { if (fails.size > 5000) fails.clear(); for (const k of keys) { const f = fails.get(k); fails.set(k, f && f.t > t ? { n: f.n + 1, t: f.t } : { n: 1, t: t + 9e5 }); } throw new HttpError(401, 'اسم المستخدم أو كلمة السر غلط'); }
  fails.delete(keys[0]); return row;
}
export function startSession(u) { const tok = crypto.randomBytes(32).toString('hex'); run('DELETE FROM sessions WHERE expires<?', Date.now()); run('INSERT INTO sessions VALUES(?,?,?)', sha(tok), u.id, Date.now() + TTL); return `bayni=${tok}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${TTL / 1000}`; }
export function sessionUser(req) { const m = /(?:^|;\s*)bayni=([a-f0-9]{64})/.exec(req.headers.cookie || ''); if (!m) return null; const r = get('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND u.active=1', sha(m[1]), Date.now()); if (r) r.tok = sha(m[1]); return r || null; }
export const endSession = (u) => run('DELETE FROM sessions WHERE token=?', u.tok);
export const users = () => all('SELECT * FROM users ORDER BY id').map(pub);
