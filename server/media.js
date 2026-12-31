import { spawn, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { pipeline } from 'node:stream/promises';
import { DIR, ROOT, all, get, insert, one, run, setting, update } from './db.js'; import { bad, HttpError, now } from './util.js';
export const EXT = { mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
// demuxers مسموحة فقط: يمنع قوائم تشغيل خبيثة (m3u8/concat) من قراءة ملفات الجهاز
const DEMUX = 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,mp3,aac,wav,ogg,flac,image2,png_pipe,jpeg_pipe,webp_pipe,lavfi';
export const SAFE = ['-protocol_whitelist', 'file,pipe', '-format_whitelist', DEMUX];
// نسخة Homebrew العادية بلا libass، فما بتكتب نص عالفيديو. منفضّل أول نسخة كاملة، وإذا ما في منرجع لأول وحدة شغّالة
const BREW = ['/opt/homebrew/opt/ffmpeg-full/bin', '/usr/local/opt/ffmpeg-full/bin', '/opt/homebrew/bin', '/usr/local/bin'];
function find(name) {
  const x = process.platform === 'win32' ? '.exe' : ''; const c = [process.env[name.toUpperCase()], path.join(ROOT, 'bin', name + x), name, ...BREW.map((d) => `${d}/${name}`)].filter(Boolean); let first = null;
  const sh = (p, ...a) => spawnSync(p, ['-hide_banner', ...a], { encoding: 'utf8', windowsHide: true });
  for (const p of c) { const v = sh(p, '-version'); if (v.status !== 0) continue; const b = { path: p, version: v.stdout.split('\n')[0].split(' ')[2] }; if (name !== 'ffmpeg') return b; b.text = / ass +V->V/.test(sh(p, '-filters').stdout); if (b.text) return b; first ||= b; } return first;
}
let bins; export const ff = () => bins ||= { ffmpeg: find('ffmpeg'), ffprobe: find('ffprobe') }; export const recheck = () => { bins = null; return ff(); };
export function need() { const b = ff(); if (!b.ffmpeg || !b.ffprobe) throw new HttpError(503, 'FFmpeg مش منصّب. شوف دليل التنصيب، وبعدها افتح الإعدادات واكبس «إعادة الفحص».'); return b; }
export function needText() { const b = need(); if (!b.ffmpeg.text) throw new HttpError(503, 'نسخة FFmpeg عندك ما بتكتب نص عالفيديو (ناقصها libass). على ماك: brew install ffmpeg-full، وبعدها افتح الإعدادات واكبس «إعادة الفحص».'); return b; }
// على ويندوز ffmpeg بيكون مرات وراه برنامج وسيط (Chocolatey)، فلازم نوقّف الشجرة كلها
const kill = (p) => { if (!p) return; if (process.platform === 'win32') spawn('taskkill', ['/T', '/F', '/PID', String(p.pid)], { windowsHide: true, stdio: 'ignore' }).on('error', () => p.kill()); else p.kill('SIGKILL'); };
export function exec(bin, args, { cwd, onOut, job, max = 8e6 } = {}) {
  return new Promise((ok, no) => {
    const p = spawn(need()[bin].path, args, { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); if (job) job.proc = p; let o = '', e = '';
    p.stdout.on('data', (d) => { if (onOut) onOut(String(d)); else if (o.length < max) o += d; }); p.stderr.on('data', (d) => { e = (e + d).slice(-max); }); p.on('error', no);
    p.on('close', (c) => { if (job) job.proc = null; if (job?.cancelled) no(new Error('أُلغيت')); else c ? no(Object.assign(new Error(`ffmpeg: ${e.trim().split('\n').slice(-4).join(' | ').slice(-600)}`), { stderr: e })) : ok({ out: o, err: e }); });
  });
}
export async function probe(file) {
  let j; try { j = JSON.parse((await exec('ffprobe', ['-v', 'error', ...SAFE, '-show_format', '-show_streams', '-of', 'json', file])).out); } catch (e) { if (e instanceof HttpError) throw e; throw bad('الملف تالف أو صيغته مش مدعومة'); }
  const v = j.streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic), a = j.streams.find((s) => s.codec_type === 'audio'); const img = /image2|_pipe/.test(j.format.format_name) || (v && !a && /^(png|mjpeg|webp)$/.test(v.codec_name) && !(Number(j.format.duration) > 0.1));
  let dur = Number(j.format.duration) || 0;
  if (!img && !dur) { const r = await exec('ffmpeg', ['-hide_banner', ...SAFE, '-i', file, '-f', 'null', '-']); const m = [...r.err.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop(); if (m) dur = +m[1] * 3600 + +m[2] * 60 + +m[3]; } // تسجيلات المتصفح بلا مدة
  const rot = Math.abs(Number(v?.side_data_list?.find((x) => x.rotation !== undefined)?.rotation || 0)) % 180 === 90; if (!v && !a) throw bad('ما في صورة ولا صوت بهالملف');
  return { kind: img ? 'image' : v ? 'video' : 'audio', duration: img ? null : Math.round(dur * 1000) / 1000, width: v ? (rot ? v.height : v.width) : null, height: v ? (rot ? v.width : v.height) : null, has_audio: a ? 1 : 0 };
}
export async function thumb(file, info, id) {
  const name = `${id}.jpg`, dst = path.join(DIR.thumbs, name);
  try {
    if (info.kind === 'audio') await exec('ffmpeg', ['-v', 'error', '-y', ...SAFE, '-i', file, '-filter_complex', 'color=0x2b201b:s=480x270[b];[0:a]aformat=channel_layouts=mono,showwavespic=s=480x270:colors=0xe0a83e[w];[b][w]overlay=format=auto', '-frames:v', '1', dst]);
    else await exec('ffmpeg', ['-v', 'error', '-y', ...(info.kind === 'video' ? ['-ss', String(Math.min(1, info.duration / 3))] : []), ...SAFE, '-i', file, '-vf', "scale='min(480,iw)':-2", '-frames:v', '1', '-q:v', '4', dst]);
    return fs.existsSync(dst) ? name : null;
  } catch { return null; }
}
export async function register(tmp, name, ext, x = {}) {
  let info; try { info = await probe(tmp); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  const id = crypto.randomUUID(), file = `${id}.${ext}`; fs.renameSync(tmp, path.join(DIR.media, file)); const th = await thumb(path.join(DIR.media, file), info, id);
  return insert('media', { ...x, ...info, name: name.slice(0, 200), file, thumb: th, mime: EXT[ext], size: fs.statSync(path.join(DIR.media, file)).size, origin: x.origin || 'مرفوع' }, { internal: true });
}
export async function upload(req, qs) {
  need(); const name = path.basename(String(qs.name || 'ملف').replace(/\\/g, '/')); const ext = (name.split('.').pop() || '').toLowerCase(); if (!EXT[ext]) throw bad('صيغة مش مدعومة. المسموح: ' + Object.keys(EXT).join('، '));
  const max = setting('max_upload_mb', 4096) * 1048576; if (Number(req.headers['content-length']) > max) throw new HttpError(413, 'الملف أكبر من الحد المسموح');
  const tmp = path.join(DIR.work, `up-${crypto.randomUUID()}.${ext}`); let n = 0;
  // pipeline بيمسك أخطاء الكتابة كمان (هارد ممتلئ) بدل ما توقّع الخادم
  try { await pipeline(req, async function* (src) { for await (const c of src) { n += c.length; if (n > max) throw new HttpError(413, 'الملف أكبر من الحد المسموح'); yield c; } }, fs.createWriteStream(tmp)); if (!n) throw bad('الملف فاضي'); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return register(tmp, name.replace(/\.[^.]+$/, ''), ext, { origin: qs.origin === 'تسجيل' ? 'تسجيل' : 'مرفوع', episode_id: qs.episode_id || null, project_id: qs.project_id || null });
}
export const mediaPath = (m) => path.join(DIR.media, path.basename(m.file));

// ── طابور المهام: عملية واحدة كل مرة حتى يبقى الجهاز سلس ──
const live = new Map(), queue = []; let busy = false;
export function enqueue(kind, title, input, user, fn) {
  const r = run('INSERT INTO jobs(kind,title,status,input,user_id,created_at) VALUES(?,?,?,?,?,?)', kind, title, 'بالانتظار', JSON.stringify(input), user, now()); const j = { id: Number(r.lastInsertRowid), fn, input }; live.set(j.id, j); queue.push(j); pump(); return job(j.id);
}
export const job = (id) => { const j = get('SELECT j.id,j.kind,j.title,j.status,j.progress,j.media_id,j.error,j.created_at,j.finished_at,m.thumb,m.name media_name FROM jobs j LEFT JOIN media m ON m.id=j.media_id WHERE j.id=?', Number(id)); if (!j) throw new HttpError(404, 'العملية غير موجودة'); return j; };
export const jobs = () => all('SELECT j.id,j.kind,j.title,j.status,j.progress,j.media_id,j.error,j.created_at,j.finished_at,m.thumb FROM jobs j LEFT JOIN media m ON m.id=j.media_id AND m.deleted_at IS NULL ORDER BY j.id DESC LIMIT 60');
export const active = () => busy;
async function pump() {
  if (busy) return; const j = queue.shift(); if (!j) return; busy = true; run("UPDATE jobs SET status='شغّالة' WHERE id=?", j.id); let last = 0;
  j.progress = (p) => { const t = Date.now(); if (t - last > 400) { last = t; run('UPDATE jobs SET progress=? WHERE id=?', Math.min(0.99, Math.max(0, p)), j.id); } };
  try { const m = await j.fn(j); if (j.cancelled) throw new Error('أُلغيت'); run("UPDATE jobs SET status='تمّت',progress=1,media_id=?,finished_at=? WHERE id=?", m?.id ?? null, now(), j.id); }
  catch (e) { run('UPDATE jobs SET status=?,error=?,finished_at=? WHERE id=?', j.cancelled ? 'أُلغيت' : 'فشلت', j.cancelled ? null : e.message, now(), j.id); }
  live.delete(j.id); busy = false; setImmediate(pump);
}
export function cancel(id) {
  const j = live.get(Number(id)); if (!j) throw bad('العملية خلصت أو مش موجودة'); j.cancelled = true; const i = queue.indexOf(j);
  if (i >= 0) { queue.splice(i, 1); live.delete(j.id); run("UPDATE jobs SET status='أُلغيت',finished_at=? WHERE id=?", now(), j.id); } else kill(j.proc); return job(id);
}
export const recoverJobs = () => { run("UPDATE jobs SET status='فشلت',error='انقطع التشغيل قبل ما تخلص',finished_at=? WHERE status IN ('بالانتظار','شغّالة')", now()); for (const f of fs.readdirSync(DIR.work)) fs.rmSync(path.join(DIR.work, f), { recursive: true, force: true }); };
export async function silences(m, db = -35, min = 0.6) {
  if (!m.has_audio) throw bad('ما في صوت بهالملف'); const r = await exec('ffmpeg', ['-hide_banner', '-nostats', ...SAFE, '-i', mediaPath(m), '-vn', '-af', `silencedetect=n=${Number(db)}dB:d=${Number(min)}`, '-f', 'null', '-']);
  const out = []; for (const x of r.err.matchAll(/silence_(start|end): (-?[\d.]+)/g)) x[1] === 'start' ? out.push([Math.max(0, +x[2]), m.duration]) : out.length && (out.at(-1)[1] = +x[2]); return out;
}
export const mediaOne = (id) => one('media', id); export { update };
