import { API_BASE } from '../config.js';
import { artifactBlob, formRequest } from './http.js';
import { asString } from '../util.js';

export const modrinth = {
  id: 'modrinth',
  label: 'Modrinth',
  tokenEnv: 'MODRINTH_TOKEN',

  validate({ release, target, artifacts, token, dryRun }) {
    const errors = [];
    if (!asString(target.projectId).trim()) errors.push('Modrinth project ID or slug is required.');
    if (!dryRun && !token) errors.push('Modrinth token is required (or set MODRINTH_TOKEN).');
    if (!artifacts.length) errors.push('At least one artifact is required.');
    if (!release.loaders.length) errors.push('At least one loader is required for Modrinth.');
    if (!release.gameVersions.length) errors.push('At least one Minecraft version is required for Modrinth.');
    if (!['release', 'beta', 'alpha'].includes(release.versionType)) {
      errors.push('Modrinth version type must be release, beta or alpha.');
    }
    return errors;
  },

  async publish(ctx) {
    const { release, target, artifacts, token, dryRun, log } = ctx;
    const projectId = asString(target.projectId).trim();
    const endpoint = `${API_BASE.modrinth}/version`;
    const parts = artifacts.map((_, index) => `file-${index}`);
    const primaryIndex = Math.max(
      0,
      artifacts.findIndex((artifact) => artifact.primary),
    );

    const payload = {
      project_id: projectId,
      name: release.name,
      version_number: release.version,
      changelog: release.changelog,
      version_type: release.versionType,
      game_versions: release.gameVersions,
      loaders: release.loaders,
      dependencies: release.dependencies.map((dependency) => ({
        ...(dependency.projectId ? { project_id: dependency.projectId } : {}),
        ...(dependency.versionId ? { version_id: dependency.versionId } : {}),
        dependency_type: dependency.type,
      })),
      file_parts: parts,
      primary_file: parts[primaryIndex],
      featured: Boolean(release.featured),
    };

    if (dryRun) {
      log('plan', `POST ${endpoint}`);
      log('plan', `project_id=${projectId}, version=${release.version}, files=${artifacts.length}`);
      log('plan', 'DRY RUN — no request sent to Modrinth.');
      return {
        status: 'dry-run',
        message: 'Validated Modrinth payload; nothing was uploaded.',
        url: `https://modrinth.com/project/${encodeURIComponent(projectId)}`,
        files: artifacts.map((artifact) => ({
          artifact: artifact.filename,
          status: 'dry-run',
          message: 'Would upload as a version file.',
        })),
      };
    }

    const form = new FormData();
    form.append('data', JSON.stringify(payload));
    artifacts.forEach((artifact, index) => {
      form.append(parts[index], artifactBlob(artifact), artifact.filename);
    });

    log('info', `Uploading ${artifacts.length} file(s) to Modrinth…`);
    const { data } = await formRequest(endpoint, {
      form,
      headers: { Authorization: token },
      timeout: 300_000,
    });
    const versionId = data?.id || '';
    const url = versionId
      ? `https://modrinth.com/project/${encodeURIComponent(projectId)}/version/${versionId}`
      : `https://modrinth.com/project/${encodeURIComponent(projectId)}`;
    log('success', `Modrinth version ${data?.version_number || release.version} published.`);

    return {
      status: 'success',
      message: `Published version ${data?.version_number || release.version}.`,
      url,
      files: artifacts.map((artifact, index) => ({
        artifact: artifact.filename,
        status: 'success',
        fileId: data?.files?.[index]?.hashes?.sha1 || '',
        message: artifact.primary ? 'Uploaded (primary file).' : 'Uploaded.',
      })),
    };
  },
};
