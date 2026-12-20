import { API_BASE } from '../config.js';
import { artifactBlob, formRequest, jsonRequest } from './http.js';
import { asString } from '../util.js';

const HANGAR_PLATFORM = {
  paper: 'PAPER',
  purpur: 'PAPER',
  spigot: 'PAPER',
  bukkit: 'PAPER',
  velocity: 'VELOCITY',
  waterfall: 'WATERFALL',
  bungeecord: 'WATERFALL',
};

const CHANNEL = {
  release: 'Release',
  beta: 'Snapshot',
  alpha: 'Snapshot',
};

let cachedAuth = null;

async function authenticate(apiKey) {
  const cacheKey = `${API_BASE.hangar}:${apiKey}`;
  if (
    cachedAuth &&
    cachedAuth.cacheKey === cacheKey &&
    cachedAuth.expiresAt > Date.now() + 30_000
  ) {
    return cachedAuth.token;
  }
  const { data } = await jsonRequest(`${API_BASE.hangar}/authenticate?apiKey=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
  });
  const token = data?.token;
  if (!token) throw new Error('Hangar did not return an authentication token.');
  const expiresIn = Number(data?.expiresIn || 300);
  cachedAuth = {
    cacheKey,
    token,
    expiresAt: Date.now() + Math.max(30, expiresIn) * 1000,
  };
  return token;
}

export const hangar = {
  id: 'hangar',
  label: 'Hangar',
  tokenEnv: 'HANGAR_TOKEN',
  experimental: true,

  validate({ release, target, artifacts, token, dryRun }) {
    const errors = [];
    if (!asString(target.slug).trim()) errors.push('Hangar project slug is required.');
    if (!dryRun && !token) errors.push('Hangar API token is required (or set HANGAR_TOKEN).');
    if (artifacts.length !== 1) errors.push('Hangar accepts exactly one plugin file per version.');
    if (!release.gameVersions.length) errors.push('At least one platform version is required for Hangar.');
    const platforms = release.loaders.map((loader) => HANGAR_PLATFORM[loader]).filter(Boolean);
    if (!platforms.length) {
      errors.push('Hangar needs a Paper, Purpur, Spigot, Bukkit, Velocity or Waterfall loader.');
    }
    return errors;
  },

  async publish(ctx) {
    const { release, target, artifacts, token, dryRun, log } = ctx;
    const slug = asString(target.slug).trim();
    const artifact = artifacts[0];
    const endpoint = `${API_BASE.hangar}/projects/${encodeURIComponent(slug)}/upload`;
    const platforms = [...new Set(release.loaders.map((loader) => HANGAR_PLATFORM[loader]).filter(Boolean))];
    const platformDependencies = Object.fromEntries(
      platforms.map((platform) => [platform, [...release.gameVersions]]),
    );
    const pluginDependencies = Object.fromEntries(
      platforms.map((platform) => [
        platform,
        release.dependencies
          .filter((dependency) => dependency.type === 'required' || dependency.type === 'optional')
          .map((dependency) => ({
            name: dependency.projectId || dependency.name || '',
            required: dependency.type === 'required',
            externalUrl: null,
          }))
          .filter((dependency) => dependency.name),
      ]),
    );
    const channel = asString(target.channel).trim() || CHANNEL[release.versionType] || 'Release';
    const versionUpload = {
      version: release.version,
      pluginDependencies,
      platformDependencies,
      description: release.changelog,
      files: [{ platforms, externalUrl: null }],
      channel,
    };

    if (dryRun) {
      log('plan', `POST ${API_BASE.hangar}/authenticate?apiKey=***`);
      log('plan', `POST ${endpoint} (multipart: versionUpload + file)`);
      log('plan', `version=${release.version}, channel=${channel}, platforms=${platforms.join(', ')}`);
      log('plan', `platformDependencies=${JSON.stringify(platformDependencies)}`);
      log('plan', 'DRY RUN — no request sent to Hangar.');
      return {
        status: 'dry-run',
        message: 'Validated Hangar upload plan; nothing was uploaded.',
        url: `https://hangar.papermc.io/${encodeURIComponent(slug)}`,
        files: [
          {
            artifact: artifact.filename,
            status: 'dry-run',
            message: 'Would upload as the version file.',
          },
        ],
      };
    }

    log('info', 'Authenticating with Hangar…');
    const jwt = await authenticate(token);
    const form = new FormData();
    form.append('versionUpload', JSON.stringify(versionUpload));
    form.append('files', artifactBlob(artifact), artifact.filename);

    log('info', `Uploading ${artifact.filename} to Hangar…`);
    const { data } = await formRequest(endpoint, {
      form,
      headers: { Authorization: jwt },
      timeout: 300_000,
    });
    const url = data?.url || `https://hangar.papermc.io/${encodeURIComponent(slug)}`;
    log('success', `Hangar version ${release.version} published.`);
    return {
      status: 'success',
      message: `Published version ${release.version} to Hangar.`,
      url,
      files: [
        {
          artifact: artifact.filename,
          status: 'success',
          fileId: String(data?.id || ''),
          message: 'Uploaded.',
        },
      ],
    };
  },
};
