import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs'; import path from 'node:path';
import { RES, ddl } from './schema.js'; import { bad, HttpError, norm, now } from './util.js';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const DATA = path.resolve(process.env.BAYNI_DATA || path.join(ROOT, 'DATABASE'));
export const DIR = { media: path.join(DATA, 'media'), thumbs: path.join(DATA, 'thumbs'), work: path.join(DATA, 'work'), backups: path.join(DATA, 'backups') };
export const DBFILE = path.join(DATA, 'bayni.db');
export let db;
let cache = new Map();

export function open() {
  for (const d of [DATA, ...Object.values(DIR)]) fs.mkdirSync(d, { recursive: true });
  db = new DatabaseSync(DBFILE); cache = new Map();
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL;');
  for (const q of ddl()) db.exec(q);
  // ترقية تلقائية: أي حقل جديد في schema.js يُضاف إلى الجداول القديمة
  for (const [n, r] of Object.entries(RES)) {
    const have = new Set(db.prepare(`PRAGMA table_info(${n})`).all().map((c) => c.name));
    for (const [k, f] of Object.entries(r.f)) if (!have.has(k)) db.exec(`ALTER TABLE ${n} ADD COLUMN "${k}" ${{ int: 'INTEGER', num: 'REAL', bool: 'INTEGER', ref: 'INTEGER' }[f.t] || 'TEXT'}`);
  }
  return db;
}
export function close() { cache.clear(); db.close(); }
export const q = (sql) => { let s = cache.get(sql); if (!s) { s = db.prepare(sql); if (cache.size > 400) cache.clear(); cache.set(sql, s); } return s; };
export const all = (sql, ...a) => q(sql).all(...a);
export const get = (sql, ...a) => q(sql).get(...a);
export const run = (sql, ...a) => q(sql).run(...a);
let depth = 0;
export function tx(fn) {
  if (depth) return fn();
  db.exec('BEGIN IMMEDIATE'); depth++;
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { try { db.exec('ROLLBACK'); } catch {} throw e; } finally { depth--; }
}
export const setting = (k, d) => { const r = get('SELECT value FROM settings WHERE key=?', k); return r ? JSON.parse(r.value) : d; };
export const setSetting = (k, v) => run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, JSON.stringify(v));

const validDate = (v) => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
function coerce(f, v, k) {
  const er = (m) => { throw bad(`${f.l}: ${m}`, { field: k }); };
  if (v === undefined || v === null || v === '') { if (f.req) er('حقل مطلوب'); return null; }
  switch (f.t) {
    case 'int': case 'num': {
      if (typeof v === 'string') v = v.replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[,٬]/g, '').replace('٫', '.');
      const n = Number(v); if (!Number.isFinite(n)) er('لازم يكون رقم');
      if (f.t === 'int' && !Number.isInteger(n)) er('لازم يكون رقم صحيح');
      if (f.min !== undefined && n < f.min) er(`أقل قيمة ${f.min}`); if (f.max !== undefined && n > f.max) er(`أكبر قيمة ${f.max}`);
      if (Math.abs(n) > 1e15) er('رقم كبير جداً'); return n;
    }
    case 'bool': return v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0;
    case 'date': if (!validDate(String(v))) er('تاريخ غير صالح'); return String(v);
    case 'datetime': { const m = /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d)/.exec(String(v)); if (!m || !validDate(m[1])) er('موعد غير صالح'); return `${m[1]}T${m[2]}:${m[3]}`; }
    case 'time': if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v))) er('وقت غير صالح'); return String(v);
    case 'select': if (!f.o.includes(v)) er('قيمة غير معروفة'); return v;
    case 'ref': { const n = Number(v); if (!Number.isInteger(n) || !get(`SELECT 1 FROM ${f.to} WHERE id=? AND deleted_at IS NULL`, n)) er('العنصر المرتبط غير موجود'); return n; }
    case 'list': { if (typeof v === 'string') v = v.split(/[\n،,]/); if (!Array.isArray(v)) er('لازم تكون قائمة'); v = v.map((x) => String(x).trim()).filter(Boolean); if (v.length > 200) er('القائمة طويلة جداً'); return JSON.stringify(v); }
    case 'json': { const t = JSON.stringify(typeof v === 'string' ? JSON.parse(v) : v); if (t.length > 2e6) er('حجم كبير جداً'); return t; }
    default: {
      if (typeof v === 'object') er('نص غير صالح'); v = String(v).replace(/\u0000/g, ''); if (f.t === 'str') v = v.trim();
      if (!v.trim()) { if (f.req) er('حقل مطلوب'); return null; }
      if (v.length > (f.t === 'text' ? 100000 : 400)) er('النص طويل جداً');
      if (f.url && !/^https?:\/\/[^\s<>"]+$/i.test(v)) er('الرابط لازم يبدأ بـ http');
      if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) er('بريد غير صالح'); return v;
    }
  }
}
export const def = (res) => { if (!Object.hasOwn(RES, res)) throw new HttpError(404, 'قسم غير موجود'); return RES[res]; };
export function out(res, row) {
  if (!row) return row; const o = { ...row }; delete o.search;
  for (const [k, f] of Object.entries(RES[res].f)) if (f.t === 'list' || f.t === 'json') { try { o[k] = row[k] == null ? (f.t === 'list' ? [] : null) : JSON.parse(row[k]); } catch { o[k] = f.t === 'list' ? [] : null; } }
  return o;
}
const searchOf = (d, vals) => norm(Object.entries(d.f).filter(([, f]) => ['str', 'text', 'list', 'select'].includes(f.t)).map(([k]) => vals[k] ?? '').join(' '));

export function one(res, id, { deleted = false } = {}) {
  const r = get(`SELECT * FROM ${res} WHERE id=? ${deleted ? '' : 'AND deleted_at IS NULL'}`, Number(id) || 0); if (!r) throw new HttpError(404, `${def(res).one} غير موجود`); return out(res, r);
}
export function insert(res, body, { internal = false } = {}) {
  const d = def(res), v = {};
  for (const [k, f] of Object.entries(d.f)) { if (f.ro && !internal) continue; v[k] = coerce(f, body[k] === undefined ? f.d : body[k], k); }
  if (d.order && !v[d.order]) v[d.order] = (get(`SELECT COALESCE(MAX("${d.order}"),0)+1 n FROM ${res} WHERE "${d.parent}" IS ? AND deleted_at IS NULL`, v[d.parent] ?? null).n);
  const t = now(); Object.assign(v, { search: searchOf(d, v), created_at: t, updated_at: t });
  const ks = Object.keys(v); const r = run(`INSERT INTO ${res} (${ks.map((k) => `"${k}"`)}) VALUES (${ks.map(() => '?')})`, ...ks.map((k) => v[k]));
  return one(res, Number(r.lastInsertRowid));
}
const VERSIONED = new Set(['episodes', 'scripts', 'scenes', 'timelines']);
export function update(res, id, body, { internal = false, user = null } = {}) {
  const d = def(res), old = get(`SELECT * FROM ${res} WHERE id=? AND deleted_at IS NULL`, Number(id) || 0); if (!old) throw new HttpError(404, `${d.one} غير موجود`);
  if (body._rev && body._rev !== old.updated_at) throw new HttpError(409, 'حدا عدّل هالعنصر قبلك. حدّث الصفحة لتشوف آخر نسخة.');
  const v = {};
  for (const [k, f] of Object.entries(d.f)) if (k in body && (internal || !f.ro)) v[k] = coerce(f, body[k], k);
  if ('archived' in body) v.archived = body.archived ? 1 : 0;
  const ch = Object.keys(v).filter((k) => v[k] !== old[k]); if (!ch.length) return one(res, id);
  if (VERSIONED.has(res)) {
    const { search, ...snap } = old; run('INSERT INTO versions(res,row_id,data,user_id,created_at) VALUES(?,?,?,?,?)', res, old.id, JSON.stringify(snap), user, now());
    run('DELETE FROM versions WHERE res=? AND row_id=? AND id NOT IN (SELECT id FROM versions WHERE res=? AND row_id=? ORDER BY id DESC LIMIT 30)', res, old.id, res, old.id);
  }
  let t = now(); if (t <= old.updated_at) t = new Date(Date.parse(old.updated_at) + 1).toISOString();
  v.search = searchOf(d, { ...old, ...v }); v.updated_at = t; const ks = Object.keys(v);
  run(`UPDATE ${res} SET ${ks.map((k) => `"${k}"=?`)} WHERE id=?`, ...ks.map((k) => v[k]), old.id);
  return one(res, id);
}
const children = (res) => Object.entries(RES).filter(([, r]) => r.parent && r.f[r.parent].to === res).map(([n, r]) => [n, r.parent]);
export function softDelete(res, id, t = now()) {
  def(res); const r = run(`UPDATE ${res} SET deleted_at=? WHERE id=? AND deleted_at IS NULL`, t, Number(id) || 0); if (!r.changes) return false;
  for (const [n, p] of children(res)) for (const c of all(`SELECT id FROM ${n} WHERE "${p}"=? AND deleted_at IS NULL`, Number(id))) softDelete(n, c.id, t); return true;
}
export function restore(res, id) {
  def(res); const row = get(`SELECT deleted_at FROM ${res} WHERE id=?`, Number(id) || 0); if (!row?.deleted_at) throw new HttpError(404, 'مش موجود بسلة المحذوفات');
  run(`UPDATE ${res} SET deleted_at=NULL WHERE id=?`, Number(id));
  for (const [n, p] of children(res)) for (const c of all(`SELECT id FROM ${n} WHERE "${p}"=? AND deleted_at=?`, Number(id), row.deleted_at)) restore(n, c.id);
}
export function purge(res, id) {
  def(res); id = Number(id);
  if (!get(`SELECT 1 FROM ${res} WHERE id=? AND deleted_at IS NOT NULL`, id)) throw new HttpError(404, 'مش موجود بسلة المحذوفات');
  for (const [n, p] of children(res)) for (const c of all(`SELECT id FROM ${n} WHERE "${p}"=?`, id)) { run(`UPDATE ${n} SET deleted_at=COALESCE(deleted_at,?) WHERE id=?`, now(), c.id); purge(n, c.id); }
  for (const [n, r] of Object.entries(RES)) for (const [k, f] of Object.entries(r.f)) if (f.t === 'ref' && f.to === res) run(`UPDATE ${n} SET "${k}"=NULL WHERE "${k}"=?`, id);
  const row = get(`SELECT * FROM ${res} WHERE id=?`, id); run(`DELETE FROM ${res} WHERE id=?`, id); run('DELETE FROM versions WHERE res=? AND row_id=?', res, id);
  if (res === 'media') for (const [d, f] of [[DIR.media, row.file], [DIR.thumbs, row.thumb]]) if (f) fs.rmSync(path.join(d, path.basename(f)), { force: true });
}
export function listRows(res, p = {}) {
  const d = def(res), w = [], a = [];
  w.push(p.deleted === '1' ? 'x.deleted_at IS NOT NULL' : 'x.deleted_at IS NULL'); if (p.deleted !== '1' && p.archived !== 'all') { w.push('x.archived=?'); a.push(p.archived === '1' ? 1 : 0); }
  for (const t of norm(p.q || '').split(' ').filter(Boolean).slice(0, 8)) { w.push("x.search LIKE ?"); a.push(`%${t}%`); }
  for (const [k, v] of Object.entries(p)) {
    const m = /^(f|from|to)\.(\w+)$/.exec(k); if (!m || !(m[2] === 'id' || Object.hasOwn(d.f, m[2])) || v === '') continue; const f = m[2] === 'id' ? { t: 'int' } : d.f[m[2]];
    if (m[1] === 'f') { if (v === 'null') w.push(`x."${m[2]}" IS NULL`); else { w.push(`x."${m[2]}"=?`); a.push(['int', 'num', 'ref', 'bool'].includes(f.t) ? Number(v) : v); } }
    else { w.push(`x."${m[2]}"${m[1] === 'from' ? '>=' : '<='}?`); a.push(m[1] === 'to' && f.t === 'datetime' && v.length === 10 ? v + 'T23:59' : v); }
  }
  const so = /^(-?)(\w+)$/.exec(p.sort || ''); const cols = new Set(['id', 'created_at', 'updated_at', ...Object.keys(d.f)]);
  const order = so && cols.has(so[2]) ? `x."${so[2]}" ${so[1] ? 'DESC' : 'ASC'}, x.id` : d.order ? `x."${d.order}", x.id` : 'x.id DESC';
  const limit = Math.min(Math.max(Number(p.limit) || 50, 1), 1000), offset = Math.max(Number(p.offset) || 0, 0), where = w.join(' AND ');
  const refs = Object.entries(d.f).filter(([, f]) => f.t === 'ref'); let sel = 'x.*', jn = '';
  refs.forEach(([k, f], i) => { sel += `, j${i}."${RES[f.to].title}" AS "${k.replace(/_id$/, '')}_name"`; jn += ` LEFT JOIN ${f.to} j${i} ON j${i}.id=x."${k}" AND j${i}.deleted_at IS NULL`; });
  const rows = db.prepare(`SELECT ${sel} FROM ${res} x${jn} WHERE ${where} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`).all(...a).map((r) => out(res, r));
  return { rows, total: db.prepare(`SELECT COUNT(*) n FROM ${res} x WHERE ${where}`).get(...a).n };
}
export function log(user, action, res, row) { run('INSERT INTO activity(user_id,action,res,row_id,title,created_at) VALUES(?,?,?,?,?,?)', user ?? null, action, res ?? null, row?.id ?? null, row && RES[res] ? String(row[RES[res].title] ?? '').slice(0, 120) : row?.title ?? null, now()); }
