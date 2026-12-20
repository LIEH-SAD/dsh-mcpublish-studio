import { API_BASE } from '../config.js';
import { artifactBlob, formRequest } from './http.js';
import { asString } from '../util.js';
import { loaderLabel } from '../metadata.js';

const CF_LOADER = {
  fabric: 'Fabric',
  forge: 'Forge',
  neoforge: 'NeoForge',
  quilt: 'Quilt',
  paper: 'Paper',
  purpur: 'Purpur',
  spigot: 'Spigot',
  bukkit: 'Bukkit',
  velocity: 'Velocity',
  waterfall: 'Waterfall',
  bungeecord: 'BungeeCord',
};

export const curseforge = {
  id: 'curseforge',
  label: 'CurseForge',
  tokenEnv: 'CURSEFORGE_TOKEN',

  validate({ release, target, artifacts, token, dryRun }) {
    const errors = [];
    if (!asString(target.projectId).trim()) errors.push('CurseForge project ID is required.');
    if (!dryRun && !token) errors.push('CurseForge token is required (or set CURSEFORGE_TOKEN).');
    if (!artifacts.length) errors.push('At least one artifact is required.');
    if (!release.gameVersions.length) errors.push('At least one Minecraft version is required for CurseForge.');
    if (!['release', 'beta', 'alpha'].includes(release.versionType)) {
      errors.push('CurseForge release type must be release, beta or alpha.');
    }
    if (release.changelog.length > 40_000) errors.push('CurseForge changelog is too long (40,000 character limit).');
    return errors;
  },

  async publish(ctx) {
    const { release, target, artifacts, token, dryRun, log } = ctx;
    const projectId = asString(target.projectId).trim();
    const endpoint = `${API_BASE.curseforge}/projects/${encodeURIComponent(projectId)}/upload`;
    const loaderTags = release.loaders.map((loader) => CF_LOADER[loader] || loaderLabel(loader));
    const gameVersions = [...new Set([...release.gameVersions, ...loaderTags])];

    if (dryRun) {
      log('plan', `POST ${endpoint}`);
      log('plan', `releaseType=${release.versionType}, gameVersions=${gameVersions.join(', ')}`);
      log('plan', `Would upload ${artifacts.length} file(s), one request per file.`);
      log('plan', 'DRY RUN — no request sent to CurseForge.');
      return {
        status: 'dry-run',
        message: 'Validated CurseForge upload plan; nothing was uploaded.',
        url: `https://www.curseforge.com/projects/${encodeURIComponent(projectId)}`,
        files: artifacts.map((artifact) => ({
          artifact: artifact.filename,
          status: 'dry-run',
          message: 'Would upload as a separate CurseForge file.',
        })),
      };
    }

    const files = [];
    for (const artifact of artifacts) {
      const metadata = {
        changelog: release.changelog,
        changelogType: 'markdown',
        displayName: release.name,
        releaseType: release.versionType,
        gameVersions,
      };
      const form = new FormData();
      form.append('metadata', JSON.stringify(metadata));
      form.append('file', artifactBlob(artifact), artifact.filename);
      log('info', `Uploading ${artifact.filename} to CurseForge…`);
      try {
        const { data } = await formRequest(endpoint, {
          form,
          headers: { 'X-Api-Token': token },
          timeout: 300_000,
        });
        log('success', `CurseForge file ${data?.id || artifact.filename} uploaded.`);
        files.push({
          artifact: artifact.filename,
          status: 'success',
          fileId: data?.id ? String(data.id) : '',
          message: 'Uploaded.',
        });
      } catch (error) {
        log('error', `${artifact.filename}: ${error.message}`);
        files.push({
          artifact: artifact.filename,
          status: 'failed',
          message: error.message,
        });
      }
    }

    const succeeded = files.filter((file) => file.status === 'success').length;
    const status = succeeded === files.length ? 'success' : succeeded > 0 ? 'partial' : 'failed';
    return {
      status,
      message:
        status === 'success'
          ? `Uploaded ${succeeded} file(s) to CurseForge.`
          : `${succeeded}/${files.length} file(s) uploaded to CurseForge.`,
      url: `https://www.curseforge.com/projects/${encodeURIComponent(projectId)}`,
      files,
    };
  },
};
