// تعريف كل الجداول في مكان واحد: يُبنى منه SQL، والتحقق من المدخلات، والواجهات العامة في المتصفح.
// t: str|text|int|num|bool|date|datetime|time|select|ref|list|json
const s = (l, x = {}) => ({ t: 'str', l, ...x });
const text = (l, x = {}) => ({ t: 'text', l, ...x });
const int = (l, x = {}) => ({ t: 'int', l, min: 0, ...x });
const num = (l, x = {}) => ({ t: 'num', l, min: 0, ...x });
const bool = (l, x = {}) => ({ t: 'bool', l, ...x });
const date = (l, x = {}) => ({ t: 'date', l, ...x });
const dt = (l, x = {}) => ({ t: 'datetime', l, ...x });
const sel = (l, o, x = {}) => ({ t: 'select', l, o, ...x });
const ref = (l, to, x = {}) => ({ t: 'ref', l, to, ...x });
const list = (l, x = {}) => ({ t: 'list', l, ...x });
const json = (l, x = {}) => ({ t: 'json', l, ...x });
const REQ = { req: true };

export const EP_STATUS = ['فكرة', 'مكتوبة', 'مصوّرة', 'ممنتجة', 'جاهزة', 'منشورة'];
export const PLATFORMS = ['إنستغرام', 'تيك توك', 'يوتيوب شورتس', 'يوتيوب', 'فيسبوك', 'بودكاست', 'إذاعة'];
export const MOODS = ['هادي', 'حنون', 'مشاغب', 'حزين دافي', 'محفّز', 'تأمّلي', 'مرح'];
export const FORMATS = ['وجه للكاميرا', 'تعليق صوتي', 'مشهد تمثيلي', 'مشي وحكي', 'قعدة وقهوة'];
export const COST_CATS = ['معدات', 'مواقع', 'طاقم', 'مونتاج', 'ضيافة', 'مواصلات', 'إعلانات', 'اشتراكات', 'أخرى'];

// group: من يستطيع رؤية/تعديل القسم — content | team | money | system
export const RES = {
  themes: { l: 'المحاور', one: 'محور', title: 'name', group: 'content', f: {
    name: s('الاسم', REQ), description: text('الوصف'), color: s('اللون'), position: int('الترتيب') } },
  projects: { l: 'المشاريع', one: 'مشروع', title: 'name', group: 'content', f: {
    name: s('اسم المشروع', REQ), kind: sel('النوع', ['ريلز', 'سلسلة فيديو', 'بودكاست', 'برنامج إذاعي', 'وثائقي', 'حملة', 'أخرى']),
    status: sel('الحالة', ['تخطيط', 'تصوير', 'مونتاج', 'تسليم', 'مكتمل', 'متوقف'], { d: 'تخطيط' }),
    description: text('الوصف'), start_date: date('البداية'), due_date: date('التسليم') } },
  episodes: { l: 'الحلقات', one: 'حلقة', title: 'title', group: 'content', f: {
    code: s('الرمز'), title: s('العنوان', REQ), theme_id: ref('المحور', 'themes'), project_id: ref('المشروع', 'projects'),
    status: sel('الحالة', EP_STATUS, { d: 'فكرة' }), hook: text('الافتتاحية'), part1: text('المشهد'), question: text('السؤال'),
    part2: text('القَلبة'), closing: text('الخاتمة'), mood: sel('المزاج', MOODS), format: sel('الشكل', FORMATS),
    visual: text('فكرة الصورة'), broll: list('لقطات مساندة'), music: s('الموسيقى'), caption: text('نص المنشور'),
    hashtags: list('هاشتاغ'), keywords: list('كلمات ذهبية'), tags: list('وسوم'), air_date: date('تاريخ النشر'),
    source: sel('المصدر', ['المكتبة', 'خاص'], { d: 'خاص' }), notes: text('ملاحظات') } },
  scripts: { l: 'السيناريوهات', one: 'سيناريو', title: 'title', group: 'content', f: {
    title: s('العنوان', REQ), episode_id: ref('الحلقة', 'episodes'), project_id: ref('المشروع', 'projects'),
    kind: sel('النوع', ['ريل', 'بودكاست', 'وثائقي', 'إعلان', 'مشهد درامي', 'مقابلة'], { d: 'ريل' }),
    status: sel('الحالة', ['مسودة', 'مراجعة', 'معتمد'], { d: 'مسودة' }), logline: text('الفكرة بسطر'), target_sec: int('المدة المستهدفة (ثانية)', { max: 21600, d: 60 }), notes: text('ملاحظات') } },
  scenes: { l: 'المشاهد', one: 'مشهد', title: 'heading', group: 'content', parent: 'script_id', order: 'position', f: {
    script_id: ref('السيناريو', 'scripts', REQ), position: int('الترتيب'), heading: s('عنوان المشهد', REQ),
    place: sel('المكان', ['داخلي', 'خارجي', 'داخلي/خارجي'], { d: 'داخلي' }), location: s('الموقع'),
    time: sel('الوقت', ['صبح', 'ضهر', 'عصر', 'غروب', 'ليل'], { d: 'ليل' }), action: text('الحركة'), dialogue: text('الكلام'),
    seconds: int('المدة (ث)', { max: 7200 }), purpose: s('وظيفة المشهد') } },
  shots: { l: 'اللقطات', one: 'لقطة', title: 'description', group: 'content', parent: 'scene_id', order: 'position', f: {
    script_id: ref('السيناريو', 'scripts', REQ), scene_id: ref('المشهد', 'scenes'), position: int('الترتيب'),
    size: sel('الحجم', ['عامة جداً', 'عامة', 'متوسطة', 'متوسطة قريبة', 'قريبة', 'قريبة جداً', 'تفصيلية'], { d: 'متوسطة' }),
    angle: sel('الزاوية', ['مستوى العين', 'منخفضة', 'مرتفعة', 'من فوق', 'من خلف الكتف', 'جانبية'], { d: 'مستوى العين' }),
    movement: sel('الحركة', ['ثابتة', 'تقريب بطيء', 'تبعيد بطيء', 'بان', 'تلت', 'متابعة', 'كاميرا محمولة'], { d: 'ثابتة' }),
    lens: s('العدسة'), seconds: num('المدة (ث)', { max: 3600 }), description: text('الوصف', REQ), light: s('الإضاءة'), audio: s('الصوت'), done: bool('تصوّرت') } },
  light_plans: { l: 'خطط الإضاءة', one: 'خطة إضاءة', title: 'title', group: 'content', f: {
    title: s('العنوان', REQ), episode_id: ref('الحلقة', 'episodes'), script_id: ref('السيناريو', 'scripts'), setup: s('النمط'), data: json('المخطط'), notes: text('ملاحظات') } },
  shoot_days: { l: 'أيام التصوير', one: 'يوم تصوير', title: 'title', group: 'content', cal: 'date', f: {
    title: s('العنوان', REQ), date: date('التاريخ', REQ), call_time: { t: 'time', l: 'ساعة الحضور' }, wrap_time: { t: 'time', l: 'ساعة الانتهاء' },
    location: s('الموقع'), project_id: ref('المشروع', 'projects'), episodes: list('رموز الحلقات'), crew: list('الطاقم'), gear: list('المعدات'), notes: text('ملاحظات') } },
  guests: { l: 'الضيوف', one: 'ضيف', title: 'name', group: 'team', f: {
    name: s('الاسم', REQ), specialty: s('الاختصاص'), phone: s('الهاتف'), email: s('البريد', { email: true }),
    status: sel('الحالة', ['مقترح', 'تم التواصل', 'مؤكّد', 'شارك', 'اعتذر'], { d: 'مقترح' }), topics: list('مواضيعه'), bio: text('نبذة'), rating: int('التقييم من ٥', { max: 5 }), notes: text('ملاحظات') } },
  interviews: { l: 'المقابلات', one: 'مقابلة', title: 'title', group: 'team', cal: 'scheduled_at', f: {
    title: s('العنوان', REQ), guest_id: ref('الضيف', 'guests'), episode_id: ref('الحلقة', 'episodes'), scheduled_at: dt('الموعد'),
    location: s('المكان'), minutes: int('المدة (دقيقة)', { max: 600, d: 30 }), status: sel('الحالة', ['تحضير', 'مؤكّدة', 'سُجّلت', 'أُلغيت'], { d: 'تحضير' }),
    questions: text('الأسئلة'), release_signed: bool('وقّع إذن النشر'), notes: text('ملاحظات') } },
  members: { l: 'فريق الإنتاج', one: 'عضو', title: 'name', group: 'team', f: {
    name: s('الاسم', REQ), role: sel('الدور', ['مقدّم', 'مخرج', 'مصوّر', 'مونتير', 'كاتب', 'مهندس صوت', 'إضاءة', 'منتج', 'سوشال ميديا', 'أخرى']),
    phone: s('الهاتف'), rate: num('الأجر', { money: true }), rate_unit: sel('وحدة الأجر', ['باليوم', 'بالساعة', 'بالحلقة', 'بالشهر'], { d: 'باليوم', money: true }),
    skills: list('المهارات'), active: bool('نشط', { d: 1 }), notes: text('ملاحظات') } },
  tasks: { l: 'المهام', one: 'مهمة', title: 'title', group: 'team', cal: 'due_date', f: {
    title: s('المهمة', REQ), project_id: ref('المشروع', 'projects'), episode_id: ref('الحلقة', 'episodes'), member_id: ref('المسؤول', 'members'),
    status: sel('الحالة', ['للتنفيذ', 'قيد العمل', 'مراجعة', 'منجزة'], { d: 'للتنفيذ' }), priority: sel('الأولوية', ['عادية', 'مهمة', 'عاجلة'], { d: 'عادية' }), due_date: date('الموعد'), notes: text('ملاحظات') } },
  equipment: { l: 'المعدات', one: 'قطعة', title: 'name', group: 'team', f: {
    name: s('الاسم', REQ), category: sel('الفئة', ['كاميرا', 'عدسة', 'إضاءة', 'صوت', 'حوامل', 'تخزين', 'أخرى']), qty: int('العدد', { d: 1 }),
    status: sel('الحالة', ['متوفّر', 'قيد الاستعمال', 'صيانة', 'معار'], { d: 'متوفّر' }), location: s('مكانه'), notes: text('ملاحظات') } },
  podcasts: { l: 'البودكاست', one: 'بودكاست', title: 'title', group: 'content', f: {
    title: s('الاسم', REQ), description: text('الوصف'), author: s('المقدّم'), category: s('التصنيف', { d: 'Society & Culture' }), link: s('رابط الموقع', { url: true }), media_base: s('رابط استضافة الملفات', { url: true }), explicit: bool('محتوى للكبار') } },
  podcast_episodes: { l: 'حلقات البودكاست', one: 'حلقة بودكاست', title: 'title', group: 'content', parent: 'podcast_id', cal: 'publish_at', f: {
    podcast_id: ref('البودكاست', 'podcasts', REQ), title: s('العنوان', REQ), season: int('الموسم', { d: 1 }), number: int('الرقم', { d: 1 }),
    guest_id: ref('الضيف', 'guests'), media_id: ref('ملف الصوت', 'media'), description: text('الوصف'), outline: text('المحاور'), chapters: text('الفصول (00:00 عنوان)'),
    status: sel('الحالة', ['تحضير', 'تسجيل', 'مونتاج', 'جاهزة', 'منشورة'], { d: 'تحضير' }), publish_at: dt('موعد النشر') } },
  radio_programs: { l: 'البرامج الإذاعية', one: 'برنامج إذاعي', title: 'title', group: 'content', f: {
    title: s('الاسم', REQ), station: s('الإذاعة'), days: list('أيام البث'), time: { t: 'time', l: 'ساعة البث' }, minutes: int('مدة الحلقة (دقيقة)', { d: 30, max: 1440 }), description: text('الوصف') } },
  rundowns: { l: 'جداول البث', one: 'جدول بث', title: 'title', group: 'content', cal: 'air_date', f: {
    program_id: ref('البرنامج', 'radio_programs', REQ), title: s('عنوان الحلقة', REQ), air_date: date('تاريخ البث'), status: sel('الحالة', ['تحضير', 'مكتمل', 'أُذيع'], { d: 'تحضير' }), notes: text('ملاحظات') } },
  rundown_items: { l: 'فقرات البث', one: 'فقرة', title: 'title', group: 'content', parent: 'rundown_id', order: 'position', f: {
    rundown_id: ref('الجدول', 'rundowns', REQ), position: int('الترتيب'), kind: sel('النوع', ['شارة', 'افتتاحية', 'حديث', 'مقابلة', 'اتصال', 'فاصل', 'موسيقى', 'إعلان', 'ختام'], { d: 'حديث' }),
    title: s('العنوان', REQ), seconds: int('المدة (ث)', { max: 36000, d: 120 }), text: text('النص'), media_id: ref('ملف صوتي', 'media') } },
  ideas: { l: 'بنك الأفكار', one: 'فكرة', title: 'title', group: 'content', f: {
    title: s('الفكرة', REQ), kind: sel('النوع', ['ريل', 'بودكاست', 'إذاعة', 'مقابلة', 'وثائقي قصير', 'بث مباشر', 'سلسلة']), angle: text('الزاوية'), theme_id: ref('المحور', 'themes'),
    status: sel('الحالة', ['جديدة', 'مختارة', 'استُعملت', 'مرفوضة'], { d: 'جديدة' }), rating: int('التقييم من ٥', { max: 5 }) } },
  media: { l: 'مكتبة الوسائط', one: 'ملف', title: 'name', group: 'content', nocreate: true, f: {
    name: s('الاسم', REQ), kind: sel('النوع', ['video', 'audio', 'image']), file: s('الملف', { ro: true }), thumb: s('المصغّرة', { ro: true }), mime: s('الصيغة', { ro: true }),
    size: int('الحجم', { ro: true }), duration: num('المدة', { ro: true }), width: int('العرض', { ro: true }), height: int('الارتفاع', { ro: true }), has_audio: bool('فيه صوت', { ro: true }),
    origin: sel('المصدر', ['مرفوع', 'تسجيل', 'إخراج', 'مدمج'], { ro: true }), project_id: ref('المشروع', 'projects'), episode_id: ref('الحلقة', 'episodes'), tags: list('وسوم') } },
  timelines: { l: 'المونتاج', one: 'مونتاج', title: 'title', group: 'content', f: {
    title: s('العنوان', REQ), episode_id: ref('الحلقة', 'episodes'), project_id: ref('المشروع', 'projects'), aspect: sel('القياس', ['9:16', '1:1', '4:5', '16:9'], { d: '9:16' }), data: json('الخط الزمني') } },
  effects: { l: 'المؤثرات البصرية', one: 'مؤثّر', title: 'name', group: 'content', f: {
    name: s('الاسم', REQ), category: sel('الفئة', ['دافئ', 'بارد', 'سينمائي', 'أبيض وأسود', 'قديم', 'حالم', 'خاص']), description: text('الوصف'), params: json('الإعدادات'), builtin: bool('مدمج', { ro: true }) } },
  publications: { l: 'النشر', one: 'منشور', title: 'title', group: 'content', cal: 'scheduled_at', f: {
    title: s('العنوان', REQ), episode_id: ref('الحلقة', 'episodes'), media_id: ref('الفيديو', 'media'), platform: sel('المنصّة', PLATFORMS, REQ), caption: text('النص'), hashtags: list('هاشتاغ'),
    scheduled_at: dt('الموعد'), status: sel('الحالة', ['مسودة', 'مجدول', 'منشور', 'ملغى'], { d: 'مسودة' }), url: s('رابط المنشور', { url: true }), notes: text('ملاحظات') } },
  metrics: { l: 'أرقام الأداء', one: 'قراءة', title: 'date', group: 'content', f: {
    episode_id: ref('الحلقة', 'episodes'), publication_id: ref('المنشور', 'publications'), platform: sel('المنصّة', PLATFORMS, REQ), date: date('التاريخ', REQ),
    views: int('مشاهدات'), likes: int('إعجابات'), comments: int('تعليقات'), shares: int('مشاركات'), saves: int('حفظ'), avg_watch: num('متوسط المشاهدة (ث)'), followers: int('متابعين جدد') } },
  budgets: { l: 'الميزانيات', one: 'بند ميزانية', title: 'category', group: 'money', f: {
    project_id: ref('المشروع', 'projects'), category: sel('الفئة', COST_CATS, REQ), amount: num('المبلغ بالدولار', REQ), notes: text('ملاحظات') } },
  expenses: { l: 'المصاريف', one: 'مصروف', title: 'description', group: 'money', f: {
    description: s('الوصف', REQ), project_id: ref('المشروع', 'projects'), episode_id: ref('الحلقة', 'episodes'), category: sel('الفئة', COST_CATS, REQ),
    amount: num('المبلغ', REQ), currency: sel('العملة', ['USD', 'LBP', 'EUR'], { d: 'USD' }), rate: num('كم وحدة بالدولار الواحد', { d: 1, min: 0.0001 }), date: date('التاريخ', REQ), vendor: s('المورّد'), paid: bool('مدفوع', { d: 1 }) } },
};

export const ROLES = {
  admin: { l: 'مدير', read: ['content', 'team', 'money', 'system'], write: ['content', 'team', 'money', 'system'] },
  producer: { l: 'منتج', read: ['content', 'team', 'money'], write: ['content', 'team', 'money'] },
  editor: { l: 'مونتير/كاتب', read: ['content', 'team'], write: ['content'] },
  viewer: { l: 'مشاهد', read: ['content'], write: [] },
};
export const can = (role, mode, group) => !!ROLES[role]?.[mode].includes(group);

const SQLT = { int: 'INTEGER', num: 'REAL', bool: 'INTEGER', ref: 'INTEGER' };
export function ddl() {
  const out = [];
  for (const [n, r] of Object.entries(RES)) {
    const cols = Object.entries(r.f).map(([k, f]) => `"${k}" ${SQLT[f.t] || 'TEXT'}`);
    out.push(`CREATE TABLE IF NOT EXISTS ${n} (id INTEGER PRIMARY KEY AUTOINCREMENT, ${cols.join(', ')}, search TEXT, archived INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT)`);
    for (const [k, f] of Object.entries(r.f)) if (f.t === 'ref' || ['status', 'air_date', 'date', 'scheduled_at'].includes(k)) out.push(`CREATE INDEX IF NOT EXISTS ix_${n}_${k} ON ${n}("${k}")`);
  }
  out.push(
    `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, name TEXT, role TEXT NOT NULL, pass TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
    `CREATE TABLE IF NOT EXISTS versions (id INTEGER PRIMARY KEY AUTOINCREMENT, res TEXT NOT NULL, row_id INTEGER NOT NULL, data TEXT NOT NULL, user_id INTEGER, created_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS ix_versions ON versions(res,row_id)`,
    `CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, action TEXT, res TEXT, row_id INTEGER, title TEXT, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, title TEXT, status TEXT NOT NULL, progress REAL NOT NULL DEFAULT 0, input TEXT, media_id INTEGER, error TEXT, user_id INTEGER, created_at TEXT NOT NULL, finished_at TEXT)`);
  return out;
}
