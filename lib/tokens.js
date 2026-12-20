import { HttpError } from './errors.js';

/** Platforms whose tokens may be kept in the DSH credential store. */
export const TOKEN_PLATFORMS = ['modrinth', 'curseforge', 'github', 'hangar', 'webhook'];
const SCOPE = 'dsh-mcpublish-studio';

/** Credential record key for one platform token (`<scope>/<id>`). */
export function tokenKey(platform) {
  return `${SCOPE}/${platform}-token`;
}

function credentialsOf(services) {
  if (!services) return undefined;
  if (services.credentials) return services.credentials;
  if (typeof services.get === 'function') return services.get('credentials');
  return undefined;
}

/** Read one host-stored token. Never throws: a missing/broken store reads as absent. */
export async function readStoredToken(services, platform) {
  const credentials = credentialsOf(services);
  if (!credentials || !TOKEN_PLATFORMS.includes(platform)) return '';
  try {
    const record = await credentials.readRecord(tokenKey(platform));
    return record?.kind === 'api-key' && typeof record.key === 'string' ? record.key.trim() : '';
  } catch {
    return '';
  }
}

/** Presence map for UI/status surfaces; values never leave the host. */
export async function storedTokenStatus(services) {
  const out = {};
  for (const platform of TOKEN_PLATFORMS) out[platform] = Boolean(await readStoredToken(services, platform));
  return out;
}

/**
 * Write (or remove, for an empty value) one token record in the DSH credential
 * store. Records are keyed `<scope>/<id>` and only written through modifyRecord.
 */
export async function saveStoredToken(services, platform, value) {
  const credentials = credentialsOf(services);
  if (!credentials) throw new HttpError(503, 'The DSH credentials service is unavailable; the token was not stored on this host.');
  if (!TOKEN_PLATFORMS.includes(platform)) throw new HttpError(400, `Unsupported token platform: ${platform}`);
  const key = tokenKey(platform);
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    await credentials.deleteRecord(key);
    return;
  }
  await credentials.modifyRecord(key, async (current) => {
    if (current?.kind === 'api-key' && current.key === trimmed) return undefined;
    return { kind: 'api-key', key: trimmed };
  });
}

export async function clearStoredTokens(services) {
  const credentials = credentialsOf(services);
  if (!credentials) throw new HttpError(503, 'The DSH credentials service is unavailable.');
  for (const platform of TOKEN_PLATFORMS) await credentials.deleteRecord(tokenKey(platform));
}
