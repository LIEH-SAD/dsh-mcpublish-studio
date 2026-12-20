import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// Plugin package root (holds package.json). The original standalone server read
// its settings from the project checkout; inside DSH the bundle is the root.
export const ROOT = path.resolve(here, '..');

// Tiny zero-dependency .env loader. Process environment always wins.
try {
  const envFile = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
  for (const rawLine of envFile.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;
    let value = rawValue.trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    process.env[key] = value;
  }
} catch (error) {
  if (error.code !== 'ENOENT') console.warn(`Could not read .env: ${error.message}`);
}

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

export const APP_NAME = 'MCPublish Studio';
export const APP_VERSION = pkg.version;
export const USER_AGENT = `${APP_NAME}/${APP_VERSION} (+https://github.com/Kira-NT/mc-publish)`;

export const HOST = process.env.HOST || '127.0.0.1';
const requestedPort = Number(process.env.PORT);
export const PORT =
  Number.isInteger(requestedPort) && requestedPort > 0 && requestedPort < 65536
    ? requestedPort
    : 4173;

const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
// The standalone app defaulted to <project>/data; the DSH plugin keeps its
// mutable data under DSH_HOME so plugin upgrades never touch user data.
export const DATA_DIR = path.resolve(process.env.MCP_DATA_DIR || path.join(dshHome, 'mcpublish-studio'));
export const ARTIFACTS_DIR = path.join(DATA_DIR, 'artifacts');
export const STORE_FILE = path.join(DATA_DIR, 'store.json');

const requestedMaxUpload = Number(process.env.MCP_MAX_UPLOAD);
export const MAX_UPLOAD = Math.max(
  1024 * 1024,
  Number.isFinite(requestedMaxUpload) && requestedMaxUpload > 0
    ? requestedMaxUpload
    : 200 * 1024 * 1024,
);
export const MAX_JSON_BODY = 2 * 1024 * 1024;

export const WEB_DIR = path.join(ROOT, 'web');

const apiBase = (value, fallback) => String(value || fallback).replace(/\/+$/, '');

export const API_BASE = {
  modrinth: apiBase(process.env.MCP_MODRINTH_API, 'https://api.modrinth.com/v2'),
  curseforge: apiBase(process.env.MCP_CURSEFORGE_API, 'https://minecraft.curseforge.com/api'),
  github: apiBase(process.env.MCP_GITHUB_API, 'https://api.github.com'),
  hangar: apiBase(process.env.MCP_HANGAR_API, 'https://hangar.papermc.io/api/v1'),
};

export const TOKEN_ENV = {
  modrinth: 'MODRINTH_TOKEN',
  curseforge: 'CURSEFORGE_TOKEN',
  github: 'GITHUB_TOKEN',
  hangar: 'HANGAR_TOKEN',
};

export function envToken(platform) {
  const key = TOKEN_ENV[platform];
  return key ? String(process.env[key] || '').trim() : '';
}

export function envTokenStatus() {
  return Object.fromEntries(
    Object.entries(TOKEN_ENV).map(([platform, key]) => [platform, Boolean(process.env[key])]),
  );
}

export const SUPPORTED_PLATFORMS = ['modrinth', 'curseforge', 'github', 'hangar', 'webhook'];
