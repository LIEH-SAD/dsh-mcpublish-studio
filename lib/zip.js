import zlib from 'node:zlib';

const EOCD_SIG = 0x06054b50;
const CENTRAL_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;
const MAX_ENTRY_SIZE = 16 * 1024 * 1024;

/**
 * Minimal ZIP reader for JAR inspection. It only reads the central directory and
 * inflates the handful of metadata files we care about, so no native deps are needed.
 */
export function readZipEntries(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) return null;
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) return null;

  let eocd = -1;
  const earliest = Math.max(0, buffer.length - 22 - 0xffff);
  for (let offset = buffer.length - 22; offset >= earliest; offset -= 1) {
    if (buffer.readUInt32LE(offset) === EOCD_SIG) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) return null;

  const count = buffer.readUInt16LE(eocd + 10);
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  if (cdOffset >= buffer.length || count > 20000) return null;

  const entries = new Map();
  let offset = cdOffset;
  for (let index = 0; index < count; index += 1) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== CENTRAL_SIG) break;
    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    if (offset + 46 + nameLength > buffer.length) break;

    const name = buffer
      .toString('utf8', offset + 46, offset + 46 + nameLength)
      .replace(/\\/g, '/');
    entries.set(name, {
      name,
      flags,
      method,
      compressedSize,
      uncompressedSize,
      localOffset,
    });
    offset += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

export function readZipEntry(buffer, entry) {
  if (!entry || entry.uncompressedSize > MAX_ENTRY_SIZE) return null;
  const offset = entry.localOffset;
  if (offset + 30 > buffer.length || buffer.readUInt32LE(offset) !== LOCAL_SIG) return null;

  const nameLength = buffer.readUInt16LE(offset + 26);
  const extraLength = buffer.readUInt16LE(offset + 28);
  const dataStart = offset + 30 + nameLength + extraLength;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataStart > buffer.length || dataEnd > buffer.length) return null;
  const compressed = buffer.subarray(dataStart, dataEnd);

  try {
    if (entry.method === 0) return compressed;
    if (entry.method === 8) return zlib.inflateRawSync(compressed, { maxOutputLength: MAX_ENTRY_SIZE });
  } catch {
    return null;
  }
  return null;
}

export function readZipText(buffer, entries, name) {
  const entry = entries.get(name);
  if (!entry) return null;
  const data = readZipEntry(buffer, entry);
  if (!data) return null;
  return data.toString('utf8').replace(/^\uFEFF/, '');
}

export function isZip(buffer) {
  return readZipEntries(buffer) !== null;
}
