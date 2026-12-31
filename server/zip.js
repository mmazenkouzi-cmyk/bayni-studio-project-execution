// كاتب/قارئ ZIP بسيط بلا مكتبات. الملفات الكبيرة تُخزَّن بلا ضغط وتُكتب بالتدفّق.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { pipeline } from 'node:stream/promises'; import { Transform } from 'node:stream';
const LIMIT = 0xfffffff0;
export class ZipWriter {
  constructor(file) { this.file = file; this.fd = fs.openSync(file, 'w'); this.pos = 0; this.entries = []; }
  #w(b) { for (let o = 0; o < b.length;) o += fs.writeSync(this.fd, b, o); this.pos += b.length; }
  #head(name, crc, cs, us, method) {
    const n = Buffer.from(name), b = Buffer.alloc(30); b.writeUInt32LE(0x04034b50, 0); b.writeUInt16LE(20, 4); b.writeUInt16LE(0x800, 6); b.writeUInt16LE(method, 8); b.writeUInt16LE(0x21, 12);
    b.writeUInt32LE(crc, 14); b.writeUInt32LE(cs, 18); b.writeUInt32LE(us, 22); b.writeUInt16LE(n.length, 26); return Buffer.concat([b, n]);
  }
  add(name, data) {
    const d = Buffer.isBuffer(data) ? data : Buffer.from(data); const c = zlib.deflateRawSync(d), z = c.length < d.length; const body = z ? c : d, crc = zlib.crc32(d), off = this.pos;
    this.#w(this.#head(name, crc, body.length, d.length, z ? 8 : 0)); this.#w(body); this.entries.push({ name, crc, cs: body.length, us: d.length, method: z ? 8 : 0, off });
  }
  addFile(name, file) {
    const size = fs.statSync(file).size; if (this.pos + size > LIMIT) throw new Error('الحزمة أكبر من ٤ جيغابايت. صدّر بلا وسائط أو قسّم المشروع.');
    const off = this.pos, hs = this.#head(name, 0, size, size, 0); this.#w(hs); let crc = 0; const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(1 << 20); let n, tot = 0;
    try { while ((n = fs.readSync(fd, buf, 0, buf.length, null))) { const s = buf.subarray(0, n); crc = zlib.crc32(s, crc); this.#w(s); tot += n; } } finally { fs.closeSync(fd); }
    if (tot !== size) throw new Error('تغيّر الملف أثناء النسخ: ' + name);
    const c = Buffer.alloc(4); c.writeUInt32LE(crc); fs.writeSync(this.fd, c, 0, 4, off + 14); this.entries.push({ name, crc, cs: size, us: size, method: 0, off });
  }
  end() {
    const start = this.pos;
    for (const e of this.entries) { const n = Buffer.from(e.name), b = Buffer.alloc(46); b.writeUInt32LE(0x02014b50, 0); b.writeUInt16LE(20, 4); b.writeUInt16LE(20, 6); b.writeUInt16LE(0x800, 8); b.writeUInt16LE(e.method, 10); b.writeUInt16LE(0x21, 14); b.writeUInt32LE(e.crc, 16); b.writeUInt32LE(e.cs, 20); b.writeUInt32LE(e.us, 24); b.writeUInt16LE(n.length, 28); b.writeUInt32LE(e.off, 42); this.#w(Buffer.concat([b, n])); }
    const b = Buffer.alloc(22); b.writeUInt32LE(0x06054b50, 0); b.writeUInt16LE(this.entries.length, 8); b.writeUInt16LE(this.entries.length, 10); b.writeUInt32LE(this.pos - start, 12); b.writeUInt32LE(start, 16); this.#w(b); fs.closeSync(this.fd);
  }
  abort() { try { fs.closeSync(this.fd); } catch {} fs.rmSync(this.file, { force: true }); }
}
export class ZipReader {
  constructor(file) {
    this.file = file; const size = fs.statSync(file).size; this.fd = fs.openSync(file, 'r'); this.entries = new Map();
    try {
      const tail = Buffer.alloc(Math.min(size, 65557)); fs.readSync(this.fd, tail, 0, tail.length, size - tail.length); const p = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); if (p < 0) throw new Error('الملف مش حزمة صالحة');
      const cnt = tail.readUInt16LE(p + 10), len = tail.readUInt32LE(p + 12), off = tail.readUInt32LE(p + 16); if (off + len > size) throw new Error('الحزمة ناقصة أو تالفة');
      const cd = Buffer.alloc(len); fs.readSync(this.fd, cd, 0, len, off); let i = 0;
      for (let k = 0; k < cnt; k++) {
        if (cd.readUInt32LE(i) !== 0x02014b50) throw new Error('فهرس الحزمة تالف'); const nl = cd.readUInt16LE(i + 28), xl = cd.readUInt16LE(i + 30), cl = cd.readUInt16LE(i + 32); const name = cd.toString('utf8', i + 46, i + 46 + nl);
        if (name.includes('..') || path.isAbsolute(name) || name.includes('\\')) throw new Error('الحزمة فيها مسار غير آمن');
        this.entries.set(name, { method: cd.readUInt16LE(i + 10), crc: cd.readUInt32LE(i + 16), cs: cd.readUInt32LE(i + 20), us: cd.readUInt32LE(i + 24), off: cd.readUInt32LE(i + 42) }); i += 46 + nl + xl + cl;
      }
    } catch (e) { fs.closeSync(this.fd); throw e; }
  }
  #start(e) { const h = Buffer.alloc(30); fs.readSync(this.fd, h, 0, 30, e.off); if (h.readUInt32LE(0) !== 0x04034b50) throw new Error('ملف تالف داخل الحزمة'); return e.off + 30 + h.readUInt16LE(26) + h.readUInt16LE(28); }
  read(name, max = 100e6) {
    const e = this.entries.get(name); if (!e) return null; if (e.us > max || e.cs > max) throw new Error('ملف كبير جداً داخل الحزمة'); const b = Buffer.alloc(e.cs); fs.readSync(this.fd, b, 0, e.cs, this.#start(e));
    const d = e.method === 8 ? zlib.inflateRawSync(b, { maxOutputLength: max }) : b; if (zlib.crc32(d) !== e.crc) throw new Error('ملف تالف داخل الحزمة: ' + name); return d;
  }
  async extract(name, dest) {
    const e = this.entries.get(name); if (!e) throw new Error('ناقص من الحزمة: ' + name); if (!e.cs) { fs.writeFileSync(dest, ''); return; } const st = this.#start(e); let crc = 0, n = 0;
    const chk = new Transform({ transform(c, _, cb) { crc = zlib.crc32(c, crc); n += c.length; cb(n > e.us ? new Error('حجم غير متطابق داخل الحزمة') : null, c); } });
    await pipeline([fs.createReadStream(this.file, { start: st, end: st + e.cs - 1 }), ...(e.method === 8 ? [zlib.createInflateRaw()] : []), chk, fs.createWriteStream(dest)]);
    if (crc !== e.crc) { fs.rmSync(dest, { force: true }); throw new Error('ملف تالف داخل الحزمة: ' + name); }
  }
  close() { fs.closeSync(this.fd); }
}
