// Small zip files, without a library: zip() packs text files, withoutFolders() tidies the zip that a .docx is.
const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (bytes) => { let c = ~0; for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
const join = (parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const record = (fields) => { const out = new DataView(new ArrayBuffer(fields.reduce((n, [size]) => n + size, 0))); let at = 0; for (const [size, value] of fields) { size === 2 ? out.setUint16(at, value, true) : out.setUint32(at, value, true); at += size; } return new Uint8Array(out.buffer); };
const ending = (count, size, start) => record([[4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, size], [4, start], [2, 0]]);

export function zip(files, when = new Date()) {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1), date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const body = [], index = [];
  let at = 0;
  for (const [path, content] of Object.entries(files)) {
    const name = new TextEncoder().encode(path), data = new TextEncoder().encode(content);
    const shared = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc32(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
    body.push(record([[4, 0x04034b50], ...shared]), name, data);
    index.push(record([[4, 0x02014b50], [2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), name);
    at += 30 + name.length + data.length;
  }
  const directory = join(index);
  return join([...body, directory, ending(Object.keys(files).length, directory.length, at)]);
}

// Word has refused files with folder entries when they are opened through some co-editing services.
export function withoutFolders(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("This is not a zip file.");
  const count = view.getUint16(end + 10, true), start = view.getUint32(end + 16, true), entries = [];
  for (let i = 0, at = start; i < count; i++) {
    const size = 46 + view.getUint16(at + 28, true) + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + view.getUint16(at + 28, true)));
    entries.push({ name, header: bytes.slice(at, at + size), from: view.getUint32(at + 42, true) });
    at += size;
  }
  const starts = entries.map((e) => e.from).sort((a, b) => a - b), body = [], index = [];
  let at = 0;
  for (const e of entries.filter((x) => !x.name.endsWith("/"))) {
    const next = starts[starts.indexOf(e.from) + 1] ?? start, data = bytes.subarray(e.from, next);
    new DataView(e.header.buffer).setUint32(42, at, true);
    body.push(data); index.push(e.header); at += data.length;
  }
  const directory = join(index);
  return join([...body, directory, ending(index.length, directory.length, at)]);
}
