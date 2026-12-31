import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { DIR, ROOT, get, insert, setting, setSetting, tx } from './db.js'; import { BUILTIN, clean } from './effects.js';
/** يملأ المكتبة أول مرة فقط: المحاور، ٣٦٥ حلقة، الأفكار، المؤثرات، والموسيقى المدمجة */
export function seedIfEmpty() {
  if (setting('seeded')) return null; const f = path.join(ROOT, 'content/library.json'); if (!fs.existsSync(f)) return null; const L = JSON.parse(fs.readFileSync(f, 'utf8')), J = (a) => a.join('\n\n');
  return tx(() => {
    const T = {}; L.themes.forEach((t, i) => { T[t.id] = insert('themes', { name: t.name, description: t.description, color: t.color, position: i + 1 }).id; });
    for (const e of L.episodes) insert('episodes', { ...e, part1: J(e.part1), part2: J(e.part2), theme_id: T[e.theme], status: 'مكتوبة', source: 'المكتبة' });
    for (const x of L.ideas) insert('ideas', { ...x, theme_id: T[x.theme] });
    for (const [name, category, description, p] of BUILTIN) insert('effects', { name, category, description, params: clean(p), builtin: 1 }, { internal: true });
    const S = path.join(ROOT, 'assets/sounds'); if (fs.existsSync(path.join(S, 'index.json'))) for (const m of JSON.parse(fs.readFileSync(path.join(S, 'index.json'), 'utf8'))) { const id = crypto.randomUUID(), src = path.join(S, m.file); fs.copyFileSync(src, path.join(DIR.media, id + '.mp3')); if (fs.existsSync(src + '.jpg')) fs.copyFileSync(src + '.jpg', path.join(DIR.thumbs, id + '.jpg')); insert('media', { name: m.name, kind: 'audio', file: id + '.mp3', thumb: fs.existsSync(src + '.jpg') ? id + '.jpg' : null, mime: 'audio/mpeg', size: fs.statSync(src).size, duration: m.duration, has_audio: 1, origin: 'مدمج', tags: m.tags }, { internal: true }); }
    setSetting('seeded', true); return `${L.episodes.length} حلقة، ${L.ideas.length} فكرة، ${BUILTIN.length} مؤثّر`;
  });
}
