import fs from 'node:fs/promises';
import path from 'node:path';
import { ARTIFACTS_DIR, envToken } from './config.js';
import { HttpError } from './errors.js';
import { store } from './store.js';
import { asBoolean, asString, asStringArray, nowIso, randomId, redact, truncate } from './util.js';
import { modrinth } from './platforms/modrinth.js';
import { curseforge } from './platforms/curseforge.js';
import { github } from './platforms/github.js';
import { hangar } from './platforms/hangar.js';
import { webhook } from './platforms/webhook.js';

export const PLATFORMS = { modrinth, curseforge, github, hangar, webhook };
const ORDER = ['modrinth', 'curseforge', 'github', 'hangar', 'webhook'];
const DEPENDENCY_TYPES = new Set(['required', 'optional', 'incompatible', 'embedded']);

function normalizeVersionType(value) {
  const normalized = String(value || 'release').toLowerCase();
  if (['stable', 'production', 'final'].includes(normalized)) return 'release';
  if (['snapshot', 'dev', 'development'].includes(normalized)) return 'beta';
  return ['release', 'beta', 'alpha'].includes(normalized) ? normalized : 'release';
}

function normalizeDependencies(value) {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 50)
    .map((dependency) => {
      if (!dependency || typeof dependency !== 'object') return null;
      const projectId = asString(dependency.projectId, 120).trim();
      const versionId = asString(dependency.versionId, 120).trim();
      const type = DEPENDENCY_TYPES.has(dependency.type) ? dependency.type : 'required';
      if (!projectId && !versionId) return null;
      return {
        projectId,
        versionId,
        type,
        ...(dependency.name ? { name: asString(dependency.name, 120) } : {}),
      };
    })
    .filter(Boolean);
}

function normalizeTarget(platform, raw, token) {
  const common = { enabled: true, hasToken: Boolean(token) };
  if (platform === 'modrinth') {
    return { ...common, projectId: asString(raw.projectId, 120).trim() };
  }
  if (platform === 'curseforge') {
    return { ...common, projectId: asString(raw.projectId, 120).trim() };
  }
  if (platform === 'github') {
    return {
      ...common,
      repo: asString(raw.repo, 200).trim(),
      tag: asString(raw.tag, 120).trim(),
      commitish: asString(raw.commitish, 120).trim(),
      draft: asBoolean(raw.draft),
      prerelease: asBoolean(raw.prerelease),
      updateExisting: raw.updateExisting !== false,
    };
  }
  if (platform === 'hangar') {
    return {
      ...common,
      slug: asString(raw.slug, 120).trim(),
      channel: asString(raw.channel, 30).trim(),
    };
  }
  return {
    ...common,
    url: asString(raw.url, 2000).trim(),
  };
}

function loadArtifactRecord(artifact) {
  const storedPath = path.resolve(ARTIFACTS_DIR, artifact.id, artifact.filename);
  const expectedRoot = path.resolve(ARTIFACTS_DIR, artifact.id);
  if (!storedPath.startsWith(`${expectedRoot}${path.sep}`)) {
    throw new HttpError(500, `Artifact path is invalid for ${artifact.filename}.`);
  }
  return storedPath;
}

async function loadArtifacts(artifactIds, primaryArtifactId) {
  const ids = [...new Set((Array.isArray(artifactIds) ? artifactIds : []).map(String))].slice(0, 20);
  if (!ids.length) throw new HttpError(400, 'Add at least one artifact before publishing.');
  const artifacts = [];
  for (const id of ids) {
    const record = store.getArtifact(id);
    if (!record) throw new HttpError(400, `Artifact ${id} no longer exists.`);
    let buffer;
    try {
      buffer = await fs.readFile(loadArtifactRecord(record));
    } catch {
      throw new HttpError(400, `The file for ${record.filename} is missing from local storage.`);
    }
    artifacts.push({
      ...record,
      buffer,
      primary: id === primaryArtifactId || (!primaryArtifactId && artifacts.length === 0),
    });
  }
  if (!artifacts.some((artifact) => artifact.primary)) artifacts[0].primary = true;
  return artifacts;
}

export function buildRelease(body, artifacts) {
  const input = body && typeof body === 'object' ? body : {};
  const first = artifacts[0]?.metadata || {};
  const version = asString(input.version ?? first.version, 120).trim();
  if (!version) throw new HttpError(400, 'A release version is required.');

  const projectName = asString(input.name ?? first.projectName, 160).trim() || `Version ${version}`;
  const gameVersions = asStringArray(input.gameVersions ?? first.gameVersions, 40, 30);
  const loaders = asStringArray(input.loaders ?? first.loaders, 20, 30).map((loader) =>
    loader.toLowerCase(),
  );
  const changelog = asString(input.changelog, 100_000);
  if (!gameVersions.length) {
    throw new HttpError(400, 'Select at least one Minecraft version.');
  }
  if (!loaders.length) {
    throw new HttpError(400, 'Select at least one loader/platform.');
  }

  return {
    name: projectName,
    version,
    versionType: normalizeVersionType(input.versionType),
    gameVersions,
    loaders,
    changelog,
    featured: asBoolean(input.featured),
    dependencies: normalizeDependencies(input.dependencies),
  };
}

export function preparePublish(body) {
  const input = body && typeof body === 'object' ? body : {};
  const rawTargets = input.targets && typeof input.targets === 'object' ? input.targets : {};
  const enabled = ORDER.filter((platform) => rawTargets[platform]?.enabled);
  if (!enabled.length) throw new HttpError(400, 'Enable at least one publishing target.');

  const dryRun = asBoolean(input.dryRun);
  return {
    dryRun,
    artifactIds: input.artifactIds,
    primaryArtifactId: input.primaryArtifactId,
    targets: enabled.map((platform) => ({
      platform,
      raw: { ...rawTargets[platform] },
      token: asString(
        input.tokens?.[platform] ?? rawTargets[platform]?.token ?? envToken(platform),
        500,
      ).trim(),
    })),
  };
}

export async function executePublish(body, { publicBaseUrl }) {
  const prepared = preparePublish(body);
  const artifacts = await loadArtifacts(prepared.artifactIds, prepared.primaryArtifactId);
  const release = buildRelease(body?.release, artifacts);
  const secrets = prepared.targets.map((target) => target.token).filter(Boolean);

  const targets = prepared.targets.map(({ platform, raw, token }) => ({
    platform,
    config: normalizeTarget(platform, raw, token),
    token,
  }));

  const issues = [];
  for (const target of targets) {
    const adapter = PLATFORMS[target.platform];
    const errors = adapter.validate({
      release,
      target: target.config,
      artifacts,
      token: target.token,
      dryRun: prepared.dryRun,
    });
    for (const error of errors) issues.push(`${adapter.label}: ${error}`);
  }
  if (issues.length) throw new HttpError(400, 'Preflight check failed.', { issues });

  const run = {
    id: randomId('run'),
    createdAt: nowIso(),
    finishedAt: null,
    status: 'running',
    dryRun: prepared.dryRun,
    release,
    targets: targets.map((target) => ({
      platform: target.platform,
      ...target.config,
    })),
    artifacts: artifacts.map((artifact) => ({
      id: artifact.id,
      filename: artifact.filename,
      size: artifact.size,
      hashes: artifact.hashes,
      primary: Boolean(artifact.primary),
      metadata: artifact.metadata,
    })),
    results: [],
    logs: [],
  };
  await store.addRun(run);

  const log = (level, message) => {
    run.logs.push({
      at: nowIso(),
      level,
      message: redact(truncate(message, 4000), secrets),
    });
    if (run.logs.length > 500) run.logs.shift();
  };

  log('info', `${prepared.dryRun ? 'Dry run' : 'Publish'} started for ${release.name} (v${release.version}).`);
  log('info', `Targets: ${targets.map((target) => PLATFORMS[target.platform].label).join(', ')}.`);

  for (const target of targets) {
    const adapter = PLATFORMS[target.platform];
    log('info', `── ${adapter.label} ─────────────────────────────`);
    try {
      const result = await adapter.publish({
        release,
        target: target.config,
        artifacts,
        token: target.token,
        dryRun: prepared.dryRun,
        log,
        publicBaseUrl,
      });
      run.results.push({
        platform: target.platform,
        label: adapter.label,
        status: result.status,
        message: redact(result.message, secrets),
        url: result.url || '',
        files: (result.files || []).map((file) => ({
          ...file,
          message: redact(file.message, secrets),
        })),
      });
      log(
        result.status === 'success' || result.status === 'dry-run' ? 'success' : 'warn',
        `${adapter.label}: ${result.message}`,
      );
    } catch (error) {
      const details = error.details ? redact(error.details, secrets) : '';
      run.results.push({
        platform: target.platform,
        label: adapter.label,
        status: 'failed',
        message: redact(error.message || 'Unknown error', secrets),
        details,
        url: error.url ? redact(error.url, secrets) : '',
        files: [],
      });
      log('error', `${adapter.label} failed: ${error.message}`);
    }
  }

  const failed = run.results.filter((result) => result.status === 'failed').length;
  const partial = run.results.filter((result) => result.status === 'partial').length;
  run.status = prepared.dryRun
    ? 'dry-run'
    : failed === run.results.length
      ? 'failed'
      : failed > 0 || partial > 0
        ? 'partial'
        : 'success';
  run.finishedAt = nowIso();
  log(
    run.status === 'failed' ? 'error' : 'success',
    `Run finished with status “${run.status}”.`,
  );
  await store.updateRun(run.id, run);
  return run;
}
