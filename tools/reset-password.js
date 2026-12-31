// كلمة سر منسية: node tools/reset-password.js اسم_المستخدم كلمة_سر_جديدة
import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs'; import path from 'node:path'; import { hash } from '../server/auth.js';
const [u, p] = process.argv.slice(2); const f = path.join(path.resolve(process.env.BAYNI_DATA || path.join(import.meta.dirname, '../DATABASE')), 'bayni.db'); const end = (m) => { console.error(m); process.exit(1); };
if (!u || !p) end('الاستعمال: node tools/reset-password.js اسم_المستخدم كلمة_سر_جديدة'); if (p.length < 8) end('كلمة السر لازم تكون 8 أحرف أو أكتر'); if (!fs.existsSync(f)) end('ما لقينا قاعدة البيانات: ' + f);
const db = new DatabaseSync(f); db.exec('PRAGMA busy_timeout=5000'); const x = db.prepare('SELECT id FROM users WHERE username=?').get(u); if (!x) end('ما في مستخدم بهالاسم. الموجودين: ' + db.prepare('SELECT username FROM users').all().map((r) => r.username).join('، '));
db.prepare('UPDATE users SET pass=?, active=1 WHERE id=?').run(await hash(p), x.id); db.prepare('DELETE FROM sessions WHERE user_id=?').run(x.id); db.close(); console.log('تغيّرت كلمة السر. ادخل فيها هلّق.');
