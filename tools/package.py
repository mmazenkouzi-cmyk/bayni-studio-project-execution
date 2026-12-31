"""يجهّز dist/: BAYNI-STUDIO.zip (جاهز للتشغيل) وSOURCE-CODE.zip (مع الاختبارات والأدوات) ومجلد DATABASE نظيف وباقي الملفات."""
import os, shutil, signal, subprocess, sys, time, urllib.request, zipfile, sqlite3
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); D = os.path.join(R, 'dist'); shutil.rmtree(D, ignore_errors=True); os.makedirs(D)
DOCS = ['INSTALLATION-GUIDE-AR.md', 'USER-MANUAL-AR.md', 'TEST-REPORT.md', 'PROGRESS.md', 'TASKS.md', 'RESUME.md']
db = os.path.join(D, 'DATABASE'); p = subprocess.Popen(['node', '--no-warnings', 'server/index.js'], cwd=R, env={**os.environ, 'BAYNI_DATA': db, 'PORT': '4555'}, stdout=subprocess.DEVNULL)
for _ in range(100):
    try: urllib.request.urlopen('http://localhost:4555/api/state'); break
    except OSError: time.sleep(.2)
else: sys.exit('الخادم ما اشتغل')
p.send_signal(signal.SIGTERM); p.wait()
c = sqlite3.connect(os.path.join(db, 'bayni.db')); c.execute('PRAGMA wal_checkpoint(TRUNCATE)'); c.execute('PRAGMA journal_mode=DELETE')
assert c.execute('SELECT count(*) FROM users').fetchone()[0] == 0; assert c.execute('SELECT count(*) FROM episodes').fetchone()[0] == 365; assert c.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'; c.close()
def files(*tops):
    for t in tops:
        a = os.path.join(R, t)
        if os.path.isfile(a): yield a, t
        for d, _, fs in os.walk(a):
            for f in fs:
                if '__pycache__' not in d: yield os.path.join(d, f), os.path.relpath(os.path.join(d, f), R)
def pack(name, root, items):
    with zipfile.ZipFile(os.path.join(D, name), 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for a, r in items:
            i = zipfile.ZipInfo(f'{root}/{r}'.replace(os.sep, '/'), time.localtime()[:6]); i.create_system = 3; i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = (0o755 if os.access(a, os.X_OK) else 0o644) << 16
            with open(a, 'rb') as f: z.writestr(i, f.read())
L = [f for f in os.listdir(R) if f.startswith('start-')]
base = ['package.json', 'server', 'public', 'assets', 'content/library.json', '365-EPISODES', *L, *DOCS]
dbf = [(os.path.join(d, f), 'DATABASE/' + os.path.relpath(os.path.join(d, f), db)) for d, _, fs in os.walk(db) for f in fs]
pack('BAYNI-STUDIO.zip', 'BAYNI-STUDIO', [*files(*base, 'tools/reset-password.js'), *dbf])
pack('SOURCE-CODE.zip', 'bayni-studio-source', files(*base, 'content/raw', 'tools', 'tests', 'docs', '.gitignore'))
shutil.copytree(os.path.join(R, '365-EPISODES'), os.path.join(D, '365-EPISODES'))
for f in DOCS: shutil.copy(os.path.join(R, f), D)
for f in sorted(os.listdir(D)): print(f, os.path.getsize(os.path.join(D, f)) if os.path.isfile(os.path.join(D, f)) else '/')
