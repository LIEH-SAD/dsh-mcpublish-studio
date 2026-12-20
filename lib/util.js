import crypto from 'node:crypto';
import path from 'node:path';

export function randomId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export function nowIso() {
  return new Date().toISOString();
}

export function slugify(value, fallback = 'project') {
  const slug = String(value ?? '')
    .normalize('NFKD')
    .replace(/[^\w\s.-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .toLowerCase();
  return slug.slice(0, 64) || fallback;
}

export function cleanFilename(value, fallback = 'artifact.jar') {
  const base = path.basename(String(value ?? '').replace(/\\/g, '/'));
  const safe = base.replace(/[\u0000-\u001f<>:"/\\|?*]/g, '').trim();
  return (safe || fallback).slice(0, 180);
}

export function asString(value, max = 2000) {
  return String(value ?? '').slice(0, max);
}

export function asStringArray(value, maxItems = 100, itemMax = 80) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))]
    .slice(0, maxItems)
    .map((item) => item.slice(0, itemMax));
}

export function asBoolean(value) {
  return value === true || value === 'true' || value === 1 || value === '1';
}

export function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

export function redact(value, secrets = []) {
  let text = String(value ?? '');
  for (const secret of secrets) {
    if (secret && secret.length >= 4) text = text.split(secret).join('***');
  }
  return text;
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / 1024 ** 2).toFixed(1)} MiB`;
}

export function hashBuffer(buffer) {
  return {
    md5: crypto.createHash('md5').update(buffer).digest('hex'),
    sha1: crypto.createHash('sha1').update(buffer).digest('hex'),
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
    sha512: crypto.createHash('sha512').update(buffer).digest('hex'),
  };
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a ?? ''));
  const right = Buffer.from(String(b ?? ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function truncate(text, limit = 4000) {
  const value = String(text ?? '');
  return value.length > limit ? `${value.slice(0, limit)}\n… (truncated)` : value;
}
