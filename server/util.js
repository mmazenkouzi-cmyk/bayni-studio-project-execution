export class HttpError extends Error { constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; } }
export const bad = (m, x) => new HttpError(400, m, x);
export const now = () => new Date().toISOString();
// توحيد الحروف العربية حتى يجد البحث «احلى» و«أحلى» و«حلوة/حلوه»
export const norm = (t) => String(t ?? '').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const words = (t) => String(t ?? '').trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
export const WPS = 2.15; // كلمة بالثانية: إلقاء لبناني هادئ
export const SIGNATURE = 'وهيدا… بيني وبينك.';
export const speech = (e) => [e.hook, e.part1, e.question, e.part2, e.closing].filter(Boolean).join('\n');
export const secondsOf = (t) => Math.round(words(t).length / WPS);
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
