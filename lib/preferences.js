import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR } from './config.js';

const PREFERENCES_FILE = path.join(DATA_DIR, 'preferences.json');
const LOCALES = new Set(['en-US', 'zh-CN']);
const THEMES = new Set(['light', 'dark']);
const DEFAULTS = { locale: '', theme: 'light' };

let cache = null;
let writeQueue = Promise.resolve();

function sanitize(value) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    locale: LOCALES.has(source.locale) ? source.locale : '',
    theme: THEMES.has(source.theme) ? source.theme : DEFAULTS.theme,
  };
}

export async function readPreferences() {
  if (cache) return { ...cache };
  try {
    const raw = await fs.readFile(PREFERENCES_FILE, 'utf8');
    cache = sanitize(JSON.parse(raw));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn(`Could not read preferences.json: ${error.message}`);
    }
    cache = { ...DEFAULTS };
  }
  return { ...cache };
}

export function writePreferences(patch) {
  const task = writeQueue.then(async () => {
    const current = await readPreferences();
    const next = sanitize({ ...current, ...patch });
    await fs.mkdir(DATA_DIR, { recursive: true });
    const temporary = `${PREFERENCES_FILE}.${process.pid}.tmp`;
    await fs.writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
    await fs.rename(temporary, PREFERENCES_FILE).catch(async () => {
      await fs.rm(PREFERENCES_FILE, { force: true });
      await fs.rename(temporary, PREFERENCES_FILE);
    });
    cache = next;
    return { ...next };
  });
  writeQueue = task.catch(() => {});
  return task;
}

export function isSupportedLocale(value) {
  return LOCALES.has(value);
}

export function isSupportedTheme(value) {
  return THEMES.has(value);
}

export { PREFERENCES_FILE };
