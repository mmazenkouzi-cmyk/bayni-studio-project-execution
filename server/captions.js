import { words, bad } from './util.js';
const wt = (w) => Math.max(2, [...w.replace(/[\u064B-\u0652]/g, '')].length) + (/[.!؟?…]$/.test(w) ? 5 : /[،,:؛]$/.test(w) ? 2.5 : 0);
const r2 = (n) => Math.round(n * 100) / 100;
/** يوزّع النص على الزمن حسب طول الكلمات. speech: مقاطع فيها كلام [[من,إلى]] حتى تتوقف الترجمة مع السكتات. */
export function auto(text, start, dur, { max = 5, speech = null } = {}) {
  const chunks = [];
  for (const line of String(text).split(/\n+/)) { let c = []; const flush = () => { if (c.length) chunks.push(c); c = []; }; for (const w of line.trim().split(/\s+/).filter(Boolean)) { if (!/[\p{L}\p{N}]/u.test(w) && c.length) { c[c.length - 1] += ' ' + w; continue; } c.push(w); if (c.length >= max || (/[.!؟?…،؛:]$/.test(w) && c.length >= 2)) flush(); } flush(); }
  for (let i = chunks.length - 1; i > 0; i--) if (chunks[i].length === 1 && chunks[i - 1].length < max + 1 && !/[.!؟?…]$/.test(chunks[i - 1].at(-1))) { chunks[i - 1].push(...chunks[i]); chunks.splice(i, 1); }
  if (!chunks.length) return []; const segs = speech?.length ? speech : [[0, dur]], T = segs.reduce((a, [x, y]) => a + y - x, 0), W = chunks.flat().reduce((a, w) => a + wt(w), 0);
  const at = (t, end) => { for (const [x, y] of segs) { if (t < y - x || (end && t <= y - x + 1e-6)) return start + x + t; t -= y - x; } return start + segs.at(-1)[1]; };
  let acc = 0; return chunks.map((c) => { const a = acc; acc += c.reduce((s, w) => s + wt(w), 0); return { start: r2(at((a / W) * T)), end: r2(at((acc / W) * T, true)), text: c.join(' ') }; });
}
const ts = (t, sep) => { const ms = Math.round(t * 1000); const p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`; };
export const srt = (c) => c.map((x, i) => `${i + 1}\r\n${ts(x.start, ',')} --> ${ts(x.end, ',')}\r\n${x.text}\r\n`).join('\r\n');
export const vtt = (c) => 'WEBVTT\n\n' + c.map((x) => `${ts(x.start, '.')} --> ${ts(x.end, '.')}\n${x.text}\n`).join('\n');
export function parse(t) {
  const out = []; const T = (s) => { const p = s.replace(',', '.').split(':').map(Number); return p.reduce((a, b) => a * 60 + b, 0); };
  for (const b of String(t).replace(/^\uFEFF/, '').replace(/\r/g, '').split(/\n{2,}/)) { const m = /((?:\d+:)?\d+:\d+[.,]\d+)\s*-->\s*((?:\d+:)?\d+:\d+[.,]\d+)[^\n]*\n([\s\S]+)/.exec(b); if (m) out.push({ start: T(m[1]), end: T(m[2]), text: m[3].replace(/<[^>]+>/g, '').trim() }); }
  if (!out.length) throw bad('ما لقينا ترجمة بهالملف. الصيغ المدعومة SRT وVTT.'); return out;
}
export const wordCount = (t) => words(t).length;
