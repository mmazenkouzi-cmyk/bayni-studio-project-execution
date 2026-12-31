// كل مؤثّر = أرقام مضبوطة الحدود، تتحوّل إلى فلاتر FFmpeg. لا نقبل نص فلتر من المستخدم إطلاقاً.
export const PARAMS = {
  brightness: ['السطوع', -0.4, 0.4, 0], contrast: ['التباين', 0.5, 2, 1], saturation: ['التشبّع', 0, 2.5, 1], gamma: ['الغاما', 0.5, 2, 1], warmth: ['الدفء', -1, 1, 0],
  lift: ['رفع الأسود', 0, 0.2, 0], vignette: ['تعتيم الأطراف', 0, 1, 0], grain: ['حبيبات', 0, 40, 0], blur: ['تنعيم', 0, 8, 0], sharpen: ['حدّة', 0, 2, 0], sepia: ['سيبيا', 0, 1, 0], glow: ['توهّج', 0, 1, 0],
};
export function clean(p = {}) { const o = {}; for (const [k, [, a, b, d]] of Object.entries(PARAMS)) { const n = Number(p?.[k]); o[k] = Number.isFinite(n) && p?.[k] !== null && p?.[k] !== '' ? Math.min(b, Math.max(a, n)) : d; } return o; }
export function toFilter(raw, id = 'e') {
  const p = clean(raw), f = [], r = (n) => +n.toFixed(4);
  if (p.brightness || p.contrast !== 1 || p.saturation !== 1 || p.gamma !== 1) f.push(`eq=brightness=${r(p.brightness)}:contrast=${r(p.contrast)}:saturation=${r(p.saturation)}:gamma=${r(p.gamma)}`);
  if (p.sepia) { const s = p.sepia, i = 1 - s; f.push(`colorchannelmixer=${[i + 0.393 * s, 0.769 * s, 0.189 * s, 0, 0.349 * s, i + 0.686 * s, 0.168 * s, 0, 0.272 * s, 0.534 * s, i + 0.131 * s].map(r).join(':')}`); }
  if (p.warmth) f.push(`colorbalance=rs=${r(0.1 * p.warmth)}:gs=${r(0.02 * p.warmth)}:bs=${r(-0.12 * p.warmth)}:rm=${r(0.12 * p.warmth)}:gm=${r(0.03 * p.warmth)}:bm=${r(-0.14 * p.warmth)}`);
  if (p.lift) f.push(`curves=all='0/${r(p.lift)} 1/${r(1 - p.lift / 3)}'`);
  if (p.blur) f.push(`gblur=sigma=${r(p.blur)}`); if (p.sharpen) f.push(`unsharp=5:5:${r(p.sharpen)}`);
  let s = f.join(',');
  if (p.glow) s = `${s ? s + ',' : ''}format=gbrp,split[${id}a][${id}b];[${id}b]gblur=sigma=14[${id}c];[${id}a][${id}c]blend=all_mode=screen:all_opacity=${r(p.glow * 0.7)}`;
  const t = []; if (p.vignette) t.push(`vignette=angle=${r(0.25 + p.vignette * 0.75)}`); if (p.grain) t.push(`noise=alls=${Math.round(p.grain)}:allf=t`);
  return [s, ...t].filter(Boolean).join(',') || 'null';
}
export const BUILTIN = [
  ['بيني وبينك', 'دافئ', 'ستايل البرنامج: دفا، عتمة خفيفة عالأطراف، بشرة طبيعية', { contrast: 1.06, saturation: 1.05, warmth: 0.45, vignette: 0.45, brightness: -0.02 }],
  ['ضو المصباح', 'دافئ', 'كأنو في لمبة وحدة بالغرفة', { warmth: 0.8, brightness: -0.05, contrast: 1.1, vignette: 0.7 }],
  ['قهوة الصبح', 'دافئ', 'نهار ناعم ودافي', { warmth: 0.3, brightness: 0.05, gamma: 1.08, saturation: 0.95, lift: 0.03 }],
  ['غروب البحر', 'دافئ', 'برتقالي مشبّع', { warmth: 1, saturation: 1.3, contrast: 1.05 }],
  ['عسل', 'دافئ', 'ذهبي ناعم مع توهّج', { warmth: 0.7, glow: 0.35, saturation: 1.05 }],
  ['ليل بيروت', 'بارد', 'أزرق غميق للمشاهد الليلية', { warmth: -0.7, brightness: -0.08, contrast: 1.15, vignette: 0.5 }],
  ['شتوية', 'بارد', 'غيم ومطر', { warmth: -0.4, saturation: 0.7, contrast: 0.96, lift: 0.04 }],
  ['ضباب الجبل', 'بارد', 'باهت وبعيد', { warmth: -0.2, saturation: 0.55, contrast: 0.85, lift: 0.09, brightness: 0.04 }],
  ['سينما', 'سينمائي', 'تباين عالي وتشبّع محسوب', { contrast: 1.2, saturation: 0.9, vignette: 0.4, sharpen: 0.4, warmth: 0.12 }],
  ['وثائقي', 'سينمائي', 'طبيعي وحادّ', { contrast: 1.08, sharpen: 0.7, saturation: 0.92 }],
  ['دراما', 'سينمائي', 'عتمة وتركيز عالوجه', { contrast: 1.32, brightness: -0.06, saturation: 0.75, vignette: 0.85 }],
  ['فيلم ٣٥', 'سينمائي', 'حبيبات فيلم خفيفة', { grain: 12, lift: 0.035, contrast: 1.05, warmth: 0.2, saturation: 0.95 }],
  ['أبيض وأسود', 'أبيض وأسود', 'كلاسيكي', { saturation: 0, contrast: 1.12 }],
  ['صورة جريدة', 'أبيض وأسود', 'خشن مع حبيبات', { saturation: 0, contrast: 1.4, grain: 24, sharpen: 0.8 }],
  ['رمادي ناعم', 'أبيض وأسود', 'هادي للذكريات', { saturation: 0, contrast: 0.92, lift: 0.07, glow: 0.2 }],
  ['ألبوم العيلة', 'قديم', 'سيبيا صور الستّات', { sepia: 0.85, contrast: 0.95, lift: 0.05, grain: 8, vignette: 0.45 }],
  ['كاسيت التسعينات', 'قديم', 'ألوان فيديو قديم', { saturation: 1.35, contrast: 0.92, blur: 0.8, grain: 16, lift: 0.05 }],
  ['بوسترة', 'قديم', 'صيفية باهتة', { warmth: 0.4, saturation: 0.75, lift: 0.08, contrast: 0.95 }],
  ['حلم', 'حالم', 'توهّج ونعومة', { glow: 0.7, blur: 0.6, brightness: 0.02, saturation: 0.95 }],
  ['همسة', 'حالم', 'ناعم للمقاطع الحنونة', { glow: 0.4, warmth: 0.25, contrast: 0.95, lift: 0.04 }],
];
