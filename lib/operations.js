/**
 * Shared MCPublish operations. Both the JSON API (browser UI) and the agent
 * tools call these functions, so validation, storage and side effects have a
 * single implementation.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  APP_NAME,
  APP_VERSION,
  ARTIFACTS_DIR,
  DATA_DIR,
  MAX_UPLOAD,
  envToken,
  envTokenStatus,
} from './config.js';
import { HttpError } from './errors.js';
import { store } from './store.js';
import { inspectArtifact } from './metadata.js';
import { executePublish, PLATFORMS } from './publisher.js';
import { generateWorkflow } from './workflow.js';
import { readStoredToken, storedTokenStatus, TOKEN_PLATFORMS } from './tokens.js';
import {
  asString,
  asStringArray,
  cleanFilename,
  hashBuffer,
  nowIso,
  randomId,
  slugify,
} from './util.js';

export function publicPlatforms() {
  return Object.values(PLATFORMS).map((platform) => ({
    id: platform.id,
    label: platform.label,
    tokenEnv: platform.tokenEnv,
    experimental: Boolean(platform.experimental),
  }));
}

export async function workspaceState(services) {
  return {
    app: {
      name: APP_NAME,
      version: APP_VERSION,
      maxUpload: MAX_UPLOAD,
      dataDir: DATA_DIR,
      node: process.version,
    },
    platforms: publicPlatforms(),
    envTokens: envTokenStatus(),
    storedTokens: await storedTokenStatus(services),
    ...store.publicState(),
    serverTime: nowIso(),
  };
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export async function saveProject(body) {
  const input = body && typeof body === 'object' ? body : {};
  const id = input.id ? asString(input.id, 80) : randomId('prj');
  const existing = input.id ? store.data.projects.find((project) => project.id === id) : undefined;
  if (input.id && !existing) throw new HttpError(404, 'Project not found.');
  const base = existing || {};
  const pick = (key) => (input[key] !== undefined ? input[key] : base[key]);
  const name = asString(pick('name'), 120).trim();
  if (!name) throw new HttpError(400, 'Project name is required.');
  const project = {
    id,
    name,
    description: asString(pick('description'), 2000).trim(),
    modrinthId: asString(pick('modrinthId'), 120).trim(),
    curseforgeId: asString(pick('curseforgeId'), 120).trim(),
    githubRepo: asString(pick('githubRepo'), 200).trim(),
    hangarSlug: asString(pick('hangarSlug'), 120).trim(),
    defaultLoaders: asStringArray(pick('defaultLoaders'), 20, 30).map((item) => item.toLowerCase()),
    defaultGameVersions: asStringArray(pick('defaultGameVersions'), 40, 30),
    slug: existing?.slug || slugify(name),
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
  await store.upsertProject(project);
  return { project, created: !existing };
}

export async function deleteProject(id) {
  const removed = await store.removeProject(id);
  if (!removed) throw new HttpError(404, 'Project not found.');
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Artifacts                                                           */
/* ------------------------------------------------------------------ */

/**
 * Store an in-memory build artifact: hash it, deduplicate by SHA-256, read its
 * mod metadata and persist the index + file. Nothing in the archive is executed.
 */
export async function importArtifactBuffer(buffer, rawFilename, { maxUpload = MAX_UPLOAD } = {}) {
  if (!buffer?.length) throw new HttpError(400, 'The uploaded file is empty.');
  if (buffer.length > maxUpload) {
    throw new HttpError(413, `File is too large. Limit is ${Math.round(maxUpload / 1024 / 1024)} MiB.`);
  }
  const filename = cleanFilename(rawFilename, 'artifact.jar');
  const hashes = hashBuffer(buffer);
  const duplicate = store.data.artifacts.find((artifact) => artifact.hashes?.sha256 === hashes.sha256);
  if (duplicate) return { artifact: store.publicArtifact(duplicate), duplicate: true };

  const id = randomId('art');
  const directory = path.join(ARTIFACTS_DIR, id);
  const storedPath = path.join(directory, filename);
  await fsp.mkdir(directory, { recursive: true });
  await fsp.writeFile(storedPath, buffer, { flag: 'wx' });
  try {
    const metadata = inspectArtifact(buffer, filename);
    const artifact = {
      id,
      filename,
      size: buffer.length,
      hashes,
      metadata,
      createdAt: nowIso(),
      storedPath: path.relative(DATA_DIR, storedPath).replace(/\\/g, '/'),
    };
    await store.addArtifact(artifact);
    return { artifact: store.publicArtifact(artifact), duplicate: false };
  } catch (error) {
    await fsp.rm(directory, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
}

/** Import a build artifact from an absolute local file path (agent tools). */
export async function importArtifactFile(filePath, { filename } = {}) {
  const raw = asString(filePath, 4000).trim();
  if (!raw) throw new HttpError(400, 'An absolute local file path is required.');
  if (!path.isAbsolute(raw)) throw new HttpError(400, 'The artifact path must be absolute.');
  let stat;
  try {
    stat = await fsp.stat(raw);
  } catch {
    throw new HttpError(400, `File not found: ${raw}`);
  }
  if (!stat.isFile()) throw new HttpError(400, `Not a file: ${raw}`);
  if (!stat.size) throw new HttpError(400, 'The file is empty.');
  if (stat.size > MAX_UPLOAD) {
    throw new HttpError(413, `File is too large. Limit is ${Math.round(MAX_UPLOAD / 1024 / 1024)} MiB.`);
  }
  const buffer = await fs.promises.readFile(raw);
  return importArtifactBuffer(buffer, filename ? asString(filename, 300) : path.basename(raw));
}

export async function deleteArtifact(id) {
  const removed = await store.removeArtifact(id);
  if (!removed) throw new HttpError(404, 'Artifact not found.');
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Publishing + runs                                                   */
/* ------------------------------------------------------------------ */

/**
 * Resolve a publish token per platform: explicit request value first, then the
 * DSH credential-store record, then the environment variable. Empty strings do
 * not shadow a stored or environment token.
 */
export async function resolvePublishTokens(input, services) {
  const tokens = { ...(input.tokens && typeof input.tokens === 'object' ? input.tokens : {}) };
  const platforms = new Set([...TOKEN_PLATFORMS, ...Object.keys(input.targets || {})]);
  for (const platform of platforms) {
    if (asString(tokens[platform], 500).trim()) continue;
    const stored = await readStoredToken(services, platform);
    if (stored) {
      tokens[platform] = stored;
      continue;
    }
    const env = envToken(platform);
    if (env) tokens[platform] = env;
    else delete tokens[platform];
  }
  return tokens;
}

export async function runPublish(body, { publicBaseUrl, services } = {}) {
  const input = body && typeof body === 'object' ? body : {};
  const tokens = await resolvePublishTokens(input, services);
  return executePublish({ ...input, tokens }, { publicBaseUrl });
}

export function listRuns({ limit = 20, status } = {}) {
  let runs = store.data.runs;
  if (status) runs = runs.filter((run) => run.status === status);
  const bounded = Math.max(1, Math.min(100, Number.isFinite(Number(limit)) ? Number(limit) : 20));
  return { total: runs.length, runs: runs.slice(0, bounded) };
}

export function getRun(id) {
  const run = store.getRun(String(id || ''));
  if (!run) throw new HttpError(404, 'Run not found.');
  return run;
}

export async function deleteRun(id) {
  const removed = await store.removeRun(String(id || ''));
  if (!removed) throw new HttpError(404, 'Run not found.');
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Workflow                                                            */
/* ------------------------------------------------------------------ */

export function exportWorkflow(body) {
  const input = body && typeof body === 'object' ? body : {};
  const content = generateWorkflow({
    project: input.project || {},
    release: input.release || {},
    targets: input.targets || {},
  });
  return { filename: '.github/workflows/mc-publish.yml', content };
}

/* ------------------------------------------------------------------ */
/* Compact summaries for agent tools                                   */
/* ------------------------------------------------------------------ */

export function artifactSummary(artifact) {
  const metadata = artifact.metadata || {};
  return {
    id: artifact.id,
    filename: artifact.filename,
    size: artifact.size,
    sha256: artifact.hashes?.sha256 || '',
    createdAt: artifact.createdAt,
    projectName: metadata.projectName || '',
    modId: metadata.modId || '',
    version: metadata.version || '',
    loaders: metadata.loaders || [],
    gameVersions: metadata.gameVersions || [],
    source: metadata.source || 'filename',
    confidence: metadata.confidence || '',
  };
}

export function runSummary(run) {
  return {
    id: run.id,
    status: run.status,
    dryRun: Boolean(run.dryRun),
    createdAt: run.createdAt,
    finishedAt: run.finishedAt,
    release: {
      name: run.release?.name || '',
      version: run.release?.version || '',
      versionType: run.release?.versionType || '',
      gameVersions: run.release?.gameVersions || [],
      loaders: run.release?.loaders || [],
    },
    targets: (run.targets || []).map((target) => target.platform),
    results: (run.results || []).map((result) => ({
      platform: result.platform,
      status: result.status,
      message: result.message || '',
      url: result.url || '',
    })),
    artifacts: (run.artifacts || []).map((artifact) => ({ id: artifact.id, filename: artifact.filename, primary: Boolean(artifact.primary) })),
    logCount: (run.logs || []).length,
  };
}
