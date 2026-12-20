import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Build a small ZIP archive in memory for tests.
 * @param {Record<string, string | Buffer | {content: string | Buffer, store?: boolean}>} files
 */
export function makeZip(files) {
  const entries = [];
  const localParts = [];
  let offset = 0;

  for (const [rawName, rawValue] of Object.entries(files)) {
    const name = Buffer.from(rawName.replace(/\\/g, '/'), 'utf8');
    const value = typeof rawValue === 'object' && !Buffer.isBuffer(rawValue) ? rawValue : { content: rawValue };
    const data = Buffer.isBuffer(value.content) ? value.content : Buffer.from(String(value.content), 'utf8');
    const method = value.store ? 0 : 8;
    const compressed = method === 8 ? zlib.deflateRawSync(data) : data;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    entries.push(central, name);
    offset += local.length + name.length + compressed.length;
  }

  const centralSize = entries.reduce((sum, buffer) => sum + buffer.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...entries, eocd]);
}

export function makeFabricJar(overrides = {}) {
  const manifest = {
    schemaVersion: 1,
    id: 'coolmod',
    version: '1.2.3',
    name: 'Cool Mod',
    description: 'A test mod.',
    environment: 'client',
    depends: {
      minecraft: '1.20.1',
      fabricloader: '>=0.15.0',
      java: '>=17',
      clothconfig: '>=11.0.0',
    },
    ...overrides,
  };
  return makeZip({
    'fabric.mod.json': `\uFEFF${JSON.stringify(manifest, null, 2)}`,
    'assets/coolmod/icon.txt': 'icon',
    'pack.mcmeta': JSON.stringify({ pack: { pack_format: 15 } }),
  });
}
