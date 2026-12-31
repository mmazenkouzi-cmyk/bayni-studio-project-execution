import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { DIR, ROOT, get, one } from './db.js'; import { bad, norm } from './util.js'; import { SAFE, exec, ff, mediaPath, register } from './media.js'; import { toFilter } from './effects.js';
export const TRANS = { fade: 'تداخل', fadeblack: 'عبر الأسود', fadewhite: 'عبر الأبيض', dissolve: 'ذوبان', smoothleft: 'انزلاق ناعم', slideright: 'دفع لليمين', slideleft: 'دفع لليسار', circleopen: 'دائرة', wipeleft: 'مسح', zoomin: 'تقريب' };
export const ASPECT = { '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '16:9': [16, 9] };
const QUAL = { preview: { side: 480, preset: 'ultrafast', crf: 30, fps: 25 }, hd: { side: 1080, preset: 'veryfast', crf: 20, fps: 30 }, uhd: { side: 2160, preset: 'veryfast', crf: 21, fps: 30 } };
const GRAD = { night: ['0x1d1613', '0x4a3022'], lamp: ['0x2b1a0e', '0x9a6a22'], sea: ['0x10211f', '0x3d6b6c'], wine: ['0x240f12', '0x7a2b2f'], olive: ['0x1b1d10', '0x5d6636'], linen: ['0xd9c7ab', '0xf3e8d6'] };
export const BACKS = { night: 'ليل دافي', lamp: 'مصباح', sea: 'بحر', wine: 'نبيذي', olive: 'زيتوني', linen: 'كتّان' };
const N = (v, a, b, d) => { const n = Number(v); return v === null || v === undefined || v === '' || !Number.isFinite(n) ? d : Math.min(b, Math.max(a, n)); };
export const even = (n) => Math.round(n / 2) * 2;
export function dims(aspect, side) { const [a, b] = ASPECT[aspect] || ASPECT['9:16']; return a <= b ? [side, even((side * b) / a)] : [even((side * a) / b), side]; }

export function plan(tl) {
  const d = tl.data || {}, clips = []; let total = 0;
  for (const [i, c] of (Array.isArray(d.clips) ? d.clips : []).slice(0, 300).entries()) {
    const m = c.media_id ? one('media', c.media_id) : null; if (m?.kind === 'audio') throw bad(`المقطع ${i + 1} صوت بس. حطّه بخانة الصوت أو الموسيقى.`);
    const speed = m?.kind === 'video' ? N(c.speed, 0.25, 4, 1) : 1; let src = 0, dur;
    if (m?.kind === 'video') { src = N(c.in, 0, m.duration, 0); const out = N(c.out, 0, m.duration, m.duration) || m.duration; dur = (out - src) / speed; if (dur < 0.1) throw bad(`المقطع ${i + 1}: النهاية لازم تكون بعد البداية`); } else dur = N(c.dur, 0.3, 3600, 4);
    let tr = clips.length && TRANS[c.transition] ? c.transition : null, td = tr ? N(c.tdur, 0.1, 3, 0.5) : 0; if (tr) { td = Math.min(td, dur * 0.45, clips.at(-1).dur * 0.45); if (td < 0.08) { tr = null; td = 0; } }
    const at = total - td; total = at + dur;
    clips.push({ m, src, dur, speed, tr, td, at, back: GRAD[c.back] ? c.back : 'night', fit: c.fit === 'blur' ? 'blur' : 'cover', focus: N(c.focus, 0, 1, 0.5), zoom: ['in', 'out'].includes(c.zoom) ? c.zoom : null, volume: N(c.volume, 0, 3, 1), fx: c.effect_id ? get('SELECT params FROM effects WHERE id=?', Number(c.effect_id)) : null });
  }
  if (!clips.length) throw bad('ضيف مقطع واحد عالأقل للخط الزمني'); if (total > 4 * 3600) throw bad('المونتاج أطول من ٤ ساعات');
  return { clips, total, d };
}
const assT = (t) => { const c = Math.max(0, Math.round(t * 100)); return `${Math.floor(c / 360000)}:${String(Math.floor(c / 6000) % 60).padStart(2, '0')}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
const esc = (t) => String(t).replace(/\\/g, '⧵').replace(/\{/g, '(').replace(/\}/g, ')').replace(/\r?\n/g, '\\N');
const GOLD = '&H3EA8E0&', LINEN = '&HD0E3EF&';
export function ass(d, W, H, total, outroAt = null) {
  const u = Math.min(W, H) / 1080, st = d.capStyle || {}, size = Math.round(N(st.size, 40, 200, 104) * u), pos = N(st.pos, 0.05, 0.95, W < H ? 0.72 : 0.86), kw = new Set((d.keywords || []).flatMap((k) => { const w = norm(k).split(' '); return w.length > 1 ? w.filter((x) => x.length > 3) : w; }).filter((w) => w.length > 2)); const L = [];
  const ev = (a, b, style, t, layer = 0) => b > a && L.push(`Dialogue: ${layer},${assT(a)},${assT(Math.min(b, total))},${style},,0,0,0,,${t}`), xy = (y, al = 5) => `\\an${al}\\pos(${Math.round(W / 2)},${Math.round(H * y)})`;
  const strip = (w) => { const n = norm(w); return kw.has(n) || (/^(ال|و|ب|ل|ع|ف)/.test(n) && [...kw].some((k) => n.endsWith(k) && n.length - k.length <= 3)); };
  for (const c of (d.captions || []).slice(0, 5000)) {
    const a = N(c.start, 0, total, 0), b = N(c.end, 0, total, 0), ws = String(c.text || '').split(/\s+/).filter(Boolean); if (!ws.length || b <= a || (outroAt !== null && a >= outroAt)) continue; const e = outroAt === null ? b : Math.min(b, outroAt);
    if (st.mode === 'word') { const tot = ws.reduce((s, w) => s + w.length + 1, 0); let t = a; ws.forEach((_, i) => { const t2 = i === ws.length - 1 ? e : t + ((ws[i].length + 1) / tot) * (e - a); ev(t, t2, 'Cap', `{${xy(pos)}}` + ws.map((w, j) => (j === i ? `{\\c${GOLD}}${esc(w)}{\\c&HFFFFFF&}` : esc(w))).join(' '), 1); t = t2; }); }
    else ev(a, e, 'Cap', `{${xy(pos)}\\fad(80,60)}` + ws.map((w) => (strip(w) ? `{\\c${GOLD}}${esc(w)}{\\c&HFFFFFF&}` : esc(w))).join(' '), 1);
  }
  for (const t of (d.titles || []).slice(0, 300)) {
    const a = N(t.start, 0, total, 0), b = N(t.end, 0, total, a + 3); if (!String(t.text || '').trim()) continue;
    if (t.style === 'lower') ev(a, b, 'Lower', `{\\an9\\move(${W + 200 * u},${Math.round(H * 0.8)},${Math.round(W * 0.94)},${Math.round(H * 0.8)},0,350)\\fad(0,250)}${esc(t.text)}`, 3);
    else if (t.style === 'quote') ev(a, b, 'Quote', `{${xy(0.45)}\\fad(400,300)}${esc(t.text)}`, 3); else ev(a, b, 'Title', `{${xy(N(t.pos, 0.05, 0.95, 0.4))}\\fad(300,300)}${esc(t.text)}`, 3);
  }
  if (outroAt !== null) { ev(outroAt + 0.35, total, 'Outro', `{${xy(0.56)}\\fad(450,0)}${esc(d.outroText || 'بيني وبينك')}`, 5); if (d.handle) ev(outroAt + 0.7, total, 'Quote', `{${xy(0.66)}\\fs${Math.round(44 * u)}\\fad(400,0)}${esc(d.handle)}`, 5); }
  const S = (n, font, fs, col, bold, bs, ol, sh, back = '&H96000000') => `Style: ${n},${font},${Math.round(fs)},${col},${col},&H00130F0C,${back},${bold},0,0,0,100,100,0,0,${bs},${ol},${sh},5,${Math.round(W * 0.08)},${Math.round(W * 0.08)},0,-1`;
  const box = st.look === 'box';
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n${[
    S('Cap', 'Cairo Black', size, '&H00FFFFFF', 0, box ? 3 : 1, box ? 14 * u : 5 * u, box ? 0 : 3 * u).replace('&H00130F0C', box ? '&H40130F0C' : '&H00130F0C'), S('Title', 'Aref Ruqaa', 130 * u, '&H00D0E3EF', -1, 1, 4 * u, 4 * u),
    S('Lower', 'Cairo', 52 * u, '&H00130F0C', -1, 3, 18 * u, 0).replace('&H00130F0C,&H96000000', '&H003EA8E0,&H003EA8E0'), S('Quote', 'Cairo', 64 * u, '&H00D0E3EF', -1, 1, 3 * u, 3 * u), S('Outro', 'Aref Ruqaa', 150 * u, '&H003EA8E0', -1, 1, 0, 0)].join('\n')}\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${L.join('\n')}\n`;
}
// الخيار تغيّر اسمه في FFmpeg 7 وانشال القديم بعده
// نسخ git متل N-131207-gda8c815 ما إلها رقم إصدار، منعتبرها جديدة
export const graphOpt = (ver = ff().ffmpeg.version) => { const m = /^n?(\d+)\.\d/i.exec(String(ver)); return m && Number(m[1]) < 7 ? '-filter_complex_script' : '-/filter_complex'; };
export function workdir() { const w = path.join(DIR.work, crypto.randomUUID()); fs.mkdirSync(path.join(w, 'fonts'), { recursive: true }); for (const f of fs.readdirSync(path.join(ROOT, 'assets/fonts'))) if (f.endsWith('.ttf')) fs.copyFileSync(path.join(ROOT, 'assets/fonts', f), path.join(w, 'fonts', f)); return w; }

export async function render(tl, quality, job) {
  const Q = QUAL[quality] || QUAL.hd, { clips, total: body, d } = plan(tl), [W, H] = dims(tl.aspect, Q.side), fps = Q.fps, args = [], fc = []; let n = 0; const wd = workdir(), audioOnly = quality === 'mp3';
  const OUT = 2.6; let total = body, outroAt = null;
  const input = (...a) => { args.push(...a); return n++; }; const aud = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';
  try {
    for (const [i, c] of clips.entries()) {
      const fr = Math.max(1, Math.round(c.dur * fps)), fx = c.fx ? toFilter(JSON.parse(c.fx.params || '{}'), `e${i}`) : 'null'; let x;
      if (!c.m) { x = input('-f', 'lavfi', '-i', `gradients=s=${even(W / 2)}x${even(H / 2)}:r=${fps}:d=${(c.dur + 0.2).toFixed(3)}:type=radial:c0=${GRAD[c.back][1]}:c1=${GRAD[c.back][0]}:x0=${Math.round(W / 4)}:y0=${Math.round(H * 0.17)}:x1=${Math.round(W / 4)}:y1=${Math.floor(H * 0.49)}:speed=0.00001`); fc.push(`[${x}:v]scale=${W}:${H},setsar=1,format=yuv420p,${fx},format=yuv420p,trim=duration=${c.dur.toFixed(3)},setpts=PTS-STARTPTS,settb=AVTB[v${i}]`); }
      else {
        const img = c.m.kind === 'image'; x = img ? input(...SAFE, '-loop', '1', '-framerate', String(fps), '-t', (c.dur + 0.2).toFixed(3), '-i', mediaPath(c.m)) : input(...SAFE, '-ss', c.src.toFixed(3), '-t', (c.dur * c.speed + 0.2).toFixed(3), '-i', mediaPath(c.m));
        const pre = `[${x}:v]${img ? '' : `setpts=(PTS-STARTPTS)/${c.speed},`}fps=${fps},setsar=1`, k = c.zoom ? 1.5 : 1, w = even(W * k), h = even(H * k);
        const cover = `scale=${w}:${h}:force_original_aspect_ratio=increase:force_divisible_by=2,crop=${w}:${h}:(iw-ow)*${c.focus}:(ih-oh)/2`;
        const fit = c.fit === 'blur' ? `${pre},split[b${i}][f${i}];[b${i}]scale=${even(w / 4)}:${even(h / 4)}:force_original_aspect_ratio=increase,crop=${even(w / 4)}:${even(h / 4)},gblur=sigma=12,eq=brightness=-0.12,scale=${w}:${h}[bb${i}];[f${i}]scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2[ff${i}];[bb${i}][ff${i}]overlay=(W-w)/2:(H-h)/2` : `${pre},${cover}`;
        const z = c.zoom === 'in' ? `1+0.12*on/${fr}` : `1.12-0.12*on/${fr}`; const zoom = c.zoom ? `,zoompan=z='max(1,${z})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${fps},setsar=1` : '';
        fc.push(`${fit}${zoom},format=yuv420p,${fx},format=yuv420p,setsar=1,tpad=stop_mode=clone:stop_duration=1,trim=duration=${c.dur.toFixed(3)},setpts=PTS-STARTPTS,settb=AVTB[v${i}]`);
      }
      if (c.m?.has_audio && c.volume > 0) { const at = []; let s = c.speed; while (s > 2) { at.push('atempo=2'); s /= 2; } while (s < 0.5) { at.push('atempo=0.5'); s *= 2; } if (s !== 1) at.push(`atempo=${s}`); fc.push(`[${x}:a]asetpts=PTS-STARTPTS,${[...at, aud].join(',')},volume=${c.volume},afade=t=in:d=0.02,apad,atrim=duration=${c.dur.toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`); }
      else fc.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${c.dur.toFixed(3)},${aud}[a${i}]`);
    }
    let v = 'v0', a = 'a0';
    // المقاطع المتلاصقة تُجمع بعملية concat واحدة، ثم تُربط المجموعات بالانتقالات
    const groups = []; for (const [i, c] of clips.entries()) (c.tr || !groups.length ? groups[groups.push([]) - 1] : groups.at(-1)).push(i);
    groups.forEach((g, k) => { if (g.length > 1) fc.push(`${g.map((i) => `[v${i}][a${i}]`).join('')}concat=n=${g.length}:v=1:a=1[gv${k}][ga${k}]`, `[gv${k}]fps=${fps},setsar=1,settb=AVTB[hv${k}]`); });
    const gv = (k) => (groups[k].length > 1 ? `hv${k}` : `v${groups[k][0]}`), ga = (k) => (groups[k].length > 1 ? `ga${k}` : `a${groups[k][0]}`); v = gv(0); a = ga(0);
    for (let k = 1; k < groups.length; k++) { const c = clips[groups[k][0]]; fc.push(`[${v}][${gv(k)}]xfade=transition=${c.tr}:duration=${c.td.toFixed(3)}:offset=${c.at.toFixed(3)},settb=AVTB[xv${k}]`, `[${a}][${ga(k)}]acrossfade=d=${c.td.toFixed(3)}:c1=tri:c2=tri[xa${k}]`); v = `xv${k}`; a = `xa${k}`; }
    if (d.outro && !audioOnly) {
      outroAt = body; total = body + OUT; const o = input('-f', 'lavfi', '-i', `color=c=0x1d1613:s=${W}x${H}:r=${fps}:d=${OUT}`), l = input('-i', path.join(ROOT, 'assets/logo.png')), lw = even(Math.min(W, H) * 0.32);
      fc.push(`[${l}:v]scale=${lw}:-2[lg]`, `[${o}:v][lg]overlay=(W-w)/2:H*0.30,format=yuv420p,setsar=1,settb=AVTB,fps=${fps}[ov]`, `anullsrc=r=48000:cl=stereo,atrim=duration=${OUT},${aud}[oa]`, `[${v}]settb=AVTB,fps=${fps},setsar=1[pv]`, `[pv][${a}][ov][oa]concat=n=2:v=1:a=1[cv][ca]`); v = 'cv'; a = 'ca';
    }
    const audible = clips.some((c) => c.m?.has_audio && c.volume > 0) || d.voice?.media_id || d.music?.media_id || (d.sfx || []).some((s) => s.media_id);
    const T = total.toFixed(3), mix = [`[${a}]`];
    const extra = (it, k) => { const m = one('media', it.media_id); if (!m.has_audio) throw bad(`«${m.name}» ما فيه صوت`); const at = N(it.at, 0, total, 0), x = input(...SAFE, '-i', mediaPath(m)); fc.push(`[${x}:a]${aud},volume=${N(it.volume, 0, 3, 1)},adelay=${Math.round(at * 1000)}:all=1,apad,atrim=duration=${T}[${k}]`); mix.push(`[${k}]`); };
    if (d.voice?.media_id) extra(d.voice, 'voi'); (d.sfx || []).slice(0, 40).forEach((s, i) => s.media_id && extra(s, `sx${i}`));
    fc.push(`${mix.join('')}amix=inputs=${mix.length}:duration=first:normalize=0,apad,atrim=duration=${T}[spk]`); a = 'spk';
    if (d.music?.media_id) {
      const m = one('media', d.music.media_id); if (!m.has_audio) throw bad('ملف الموسيقى ما فيه صوت'); const x = input(...SAFE, '-stream_loop', '-1', '-t', T, '-i', mediaPath(m));
      fc.push(`[${x}:a]${aud},volume=${N(d.music.volume, 0, 2, 0.25)},afade=t=in:d=0.8,afade=t=out:st=${Math.max(0, total - 2).toFixed(2)}:d=2,apad,atrim=duration=${T}[mus]`);
      if (d.music.duck !== false) { fc.push('[spk]asplit[s1][s2]', '[mus][s2]sidechaincompress=threshold=0.03:ratio=6:attack=80:release=700[dk]', `[s1][dk]amix=inputs=2:duration=first:normalize=0[am]`); } else fc.push('[spk][mus]amix=inputs=2:duration=first:normalize=0[am]'); a = 'am';
    }
    fc.push(`[${a}]${d.loudness === false || !audible || total < 3.2 ? 'alimiter=limit=0.95' : 'loudnorm=I=-14:TP=-1.5:LRA=11'},aresample=48000,atrim=duration=${T}[aout]`);
    let maps;
    if (audioOnly) { if (!audible) throw bad('ما في صوت بهالمونتاج'); fc.push(`[${v}]nullsink`); maps = ['-map', '[aout]', '-c:a', 'libmp3lame', '-b:a', '192k', 'out.mp3']; }
    else {
      if (d.watermark) { const l = input('-i', path.join(ROOT, 'assets/logo.png')); fc.push(`[${l}:v]scale=${even(Math.min(W, H) * 0.09)}:-2,format=rgba,colorchannelmixer=aa=0.7[wm]`, `[${v}][wm]overlay=W*0.05:H*0.04${outroAt !== null ? `:enable='lt(t,${outroAt})'` : ''}[wv]`); v = 'wv'; }
      fs.writeFileSync(path.join(wd, 'c.ass'), ass(d, W, H, total, outroAt)); fc.push(`[${v}]ass=c.ass:fontsdir=fonts,format=yuv420p[vout]`);
      maps = ['-map', '[vout]', '-map', '[aout]', '-c:v', 'libx264', '-preset', Q.preset, '-crf', String(Q.crf), '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', 'out.mp4'];
    }
    fs.writeFileSync(path.join(wd, 'graph.txt'), fc.join(';\n'));
    await exec('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-progress', 'pipe:1', '-nostats', ...args, graphOpt(), 'graph.txt', '-t', T, ...maps], { cwd: wd, job, onOut: (s) => { const m = /out_time_us=(\d+)/.exec(s); if (m) job?.progress?.(+m[1] / 1e6 / total); } });
    const ext = audioOnly ? 'mp3' : 'mp4'; return await register(path.join(wd, `out.${ext}`), `${tl.title}${quality === 'preview' ? ' (معاينة)' : ''}`, ext, { origin: 'إخراج', episode_id: tl.episode_id, project_id: tl.project_id });
  } finally { fs.rmSync(wd, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
export async function cover({ media_id, at = 1, text, sub, aspect = '9:16', effect_id, back }) {
  const [W, H] = dims(aspect, 1080), wd = workdir(), u = 1; const m = media_id ? one('media', media_id) : null; if (m?.kind === 'audio') throw bad('اختار صورة أو فيديو'); if (!String(text || '').trim()) throw bad('اكتب نص الغلاف');
  const fx = effect_id ? toFilter(one('effects', effect_id).params) : 'null';
  const src = !m ? ['-f', 'lavfi', '-i', `gradients=s=${W}x${H}:d=1:type=radial:c0=${GRAD[back]?.[1] || GRAD.night[1]}:c1=${GRAD[back]?.[0] || GRAD.night[0]}:x0=${W / 2}:y0=${Math.round(H * 0.3)}:x1=${W / 2}:y1=${H - 2}:speed=0.00001`] : [...SAFE, ...(m.kind === 'video' ? ['-ss', String(N(at, 0, Math.max(0, m.duration - 0.1), 0))] : []), '-i', mediaPath(m)];
  let a = ass({}, W, H, 5); a = a.replace(/Style: Title,Aref Ruqaa,\d+/, `Style: Title,Aref Ruqaa,${Math.round(Math.min(W, H) * 0.165)}`) + `Dialogue: 0,0:00:00.00,0:00:05.00,Quote,,0,0,0,,{\\an7\\pos(0,0)\\bord0\\shad0\\blur90\\1c&H0A0B10&\\1a&H50&\\p1}m -200 ${Math.round(H * 0.62)} l ${W + 200} ${Math.round(H * 0.62)} ${W + 200} ${H + 300} -200 ${H + 300}\nDialogue: 1,0:00:00.00,0:00:05.00,Title,,0,0,0,,{\\an5\\pos(${W / 2},${Math.round(H * 0.68)})}${esc(text)}\n${sub ? `Dialogue: 1,0:00:00.00,0:00:05.00,Quote,,0,0,0,,{\\an5\\pos(${W / 2},${Math.round(H * 0.86)})\\c${GOLD}}${esc(sub)}\n` : ''}`;
  try { fs.writeFileSync(path.join(wd, 'c.ass'), a); await exec('ffmpeg', ['-v', 'error', '-y', ...src, '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,format=yuv420p,${fx},format=gbrp,vignette=angle=0.6,setpts=0,ass=c.ass:fontsdir=fonts`, '-frames:v', '1', '-q:v', '2', 'o.jpg'], { cwd: wd }); return await register(path.join(wd, 'o.jpg'), `غلاف ${String(text).slice(0, 60)}`, 'jpg', { origin: 'إخراج' }); }
  finally { fs.rmSync(wd, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
export async function effectPreview(params, media_id) {
  const wd = workdir(), m = media_id ? one('media', media_id) : null, file = m && m.kind !== 'audio' ? mediaPath(m) : path.join(ROOT, 'assets/sample.jpg');
  try { await exec('ffmpeg', ['-v', 'error', '-y', ...(m?.kind === 'video' ? ['-ss', String(Math.min(1, m.duration / 2))] : []), ...SAFE, '-i', file, '-vf', `scale=480:-2,format=yuv420p,${toFilter(params)},format=yuvj420p`, '-frames:v', '1', '-q:v', '4', 'o.jpg'], { cwd: wd }); return fs.readFileSync(path.join(wd, 'o.jpg')); } finally { fs.rmSync(wd, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
/** تنظيف صوت البودكاست: إزالة الهمهمة والضجيج، ضغط خفيف، ومستوى ثابت */
export async function master(m, { denoise = true, format = 'mp3', loudness = -16 }, job) {
  if (!m.has_audio) throw bad('ما في صوت بهالملف'); const wd = workdir(), ext = format === 'wav' ? 'wav' : 'mp3';
  try {
    await exec('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-progress', 'pipe:1', '-nostats', ...SAFE, '-i', mediaPath(m), '-vn', '-af', ['highpass=f=75', denoise && 'afftdn=nr=12:nf=-40', 'acompressor=threshold=0.1:ratio=3:attack=15:release=200:makeup=1.6', `loudnorm=I=${N(loudness, -30, -9, -16)}:TP=-1.5:LRA=9`, 'aresample=48000'].filter(Boolean).join(','), ...(ext === 'mp3' ? ['-c:a', 'libmp3lame', '-b:a', '160k'] : []), `o.${ext}`], { cwd: wd, job, onOut: (s) => { const x = /out_time_us=(\d+)/.exec(s); if (x) job?.progress?.(+x[1] / 1e6 / m.duration); } });
    return await register(path.join(wd, `o.${ext}`), `${m.name} (صوت نظيف)`, ext, { origin: 'إخراج', episode_id: m.episode_id, project_id: m.project_id });
  } finally { fs.rmSync(wd, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
export async function joinAudio(title, ids, job) {
  const ms = ids.map((i) => one('media', i)); if (!ms.length) throw bad('ما في ملفات صوت بهالجدول'); const wd = workdir(), T = ms.reduce((a, m) => a + m.duration, 0);
  try { await exec('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-progress', 'pipe:1', '-nostats', ...ms.flatMap((m) => [...SAFE, '-i', mediaPath(m)]), '-filter_complex', ms.map((_, i) => `[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,loudnorm=I=-16:TP=-1.5,aresample=48000[a${i}]`).join(';') + ';' + ms.map((_, i) => `[a${i}]`).join('') + `concat=n=${ms.length}:v=0:a=1[o]`, '-map', '[o]', '-c:a', 'libmp3lame', '-b:a', '192k', 'o.mp3'], { cwd: wd, job, onOut: (s) => { const x = /out_time_us=(\d+)/.exec(s); if (x) job?.progress?.(+x[1] / 1e6 / T); } }); return await register(path.join(wd, 'o.mp3'), title, 'mp3', { origin: 'إخراج' }); } finally { fs.rmSync(wd, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
