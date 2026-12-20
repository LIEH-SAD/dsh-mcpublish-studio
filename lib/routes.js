import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  APP_NAME,
  APP_VERSION,
  ARTIFACTS_DIR,
  DATA_DIR,
  MAX_JSON_BODY,
  MAX_UPLOAD,
  envTokenStatus,
} from './config.js';
import { HttpError } from './errors.js';
import { store } from './store.js';
import { inspectArtifact } from './metadata.js';
import { executePublish, PLATFORMS } from './publisher.js';
import { generateWorkflow } from './workflow.js';
import {
  asString,
  asStringArray,
  cleanFilename,
  hashBuffer,
  nowIso,
  randomId,
  slugify,
} from './util.js';

/** Prefix the DSH web server assigns to this plugin's JSON API. */
export const API_PREFIX = '/mcpublish-studio/api';

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function sendError(res, error) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  if (error instanceof HttpError) {
    sendJson(res, error.status, {
      error: error.message,
      ...(error.details !== undefined ? { details: error.details } : {}),
    });
    return;
  }
  console.error('[mcpublish-studio]', error);
  sendJson(res, 500, { error: 'Internal server error.' });
}

async function readBody(req, limit) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > limit) {
      throw new HttpError(413, `Request body is too large. Limit is ${Math.round(limit / 1024 / 1024)} MiB.`);
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, total);
}

async function readJson(req, limit = MAX_JSON_BODY) {
  const body = await readBody(req, limit);
  if (!body.length) return {};
  try {
    return JSON.parse(body.toString('utf8'));
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
}

function decodeFilename(header) {
  try {
    return decodeURIComponent(String(header || ''));
  } catch {
    throw new HttpError(400, 'The X-Filename header is not valid URL encoding.');
  }
}

function publicPlatforms() {
  return Object.values(PLATFORMS).map((platform) => ({
    id: platform.id,
    label: platform.label,
    tokenEnv: platform.tokenEnv,
    experimental: Boolean(platform.experimental),
  }));
}

async function handleUpload(req) {
  const declared = Number(req.headers['content-length'] || 0);
  if (declared > MAX_UPLOAD) {
    throw new HttpError(413, `File is too large. Limit is ${Math.round(MAX_UPLOAD / 1024 / 1024)} MiB.`);
  }
  const filename = cleanFilename(decodeFilename(req.headers['x-filename']), 'artifact.jar');
  let buffer;
  try {
    buffer = await readBody(req, MAX_UPLOAD);
  } catch (error) {
    req.resume();
    throw error;
  }
  if (!buffer.length) throw new HttpError(400, 'The uploaded file is empty.');

  const hashes = hashBuffer(buffer);
  const duplicate = store.data.artifacts.find((artifact) => artifact.hashes?.sha256 === hashes.sha256);
  if (duplicate) {
    return { artifact: store.publicArtifact(duplicate), duplicate: true };
  }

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

async function handle(req, res, url) {
  const pathname = url.pathname.slice(API_PREFIX.length) || '/';
  const method = req.method || 'GET';

  if (pathname === '/state' && method === 'GET') {
    return sendJson(res, 200, {
      app: {
        name: APP_NAME,
        version: APP_VERSION,
        maxUpload: MAX_UPLOAD,
        dataDir: DATA_DIR,
        node: process.version,
      },
      platforms: publicPlatforms(),
      envTokens: envTokenStatus(),
      ...store.publicState(),
      serverTime: nowIso(),
    });
  }

  if (pathname === '/projects' && method === 'POST') {
    const body = await readJson(req);
    const name = asString(body.name, 120).trim();
    if (!name) throw new HttpError(400, 'Project name is required.');
    const id = body.id ? asString(body.id, 80) : randomId('prj');
    const existing = store.data.projects.find((project) => project.id === id);
    if (body.id && !existing) throw new HttpError(404, 'Project not found.');
    const project = {
      id,
      name,
      description: asString(body.description, 2000).trim(),
      modrinthId: asString(body.modrinthId, 120).trim(),
      curseforgeId: asString(body.curseforgeId, 120).trim(),
      githubRepo: asString(body.githubRepo, 200).trim(),
      hangarSlug: asString(body.hangarSlug, 120).trim(),
      defaultLoaders: asStringArray(body.defaultLoaders, 20, 30).map((item) => item.toLowerCase()),
      defaultGameVersions: asStringArray(body.defaultGameVersions, 40, 30),
      slug: existing?.slug || slugify(name),
      createdAt: existing?.createdAt || nowIso(),
      updatedAt: nowIso(),
    };
    await store.upsertProject(project);
    return sendJson(res, existing ? 200 : 201, { project });
  }

  const projectMatch = /^\/projects\/([\w.-]+)$/.exec(pathname);
  if (projectMatch && method === 'DELETE') {
    const removed = await store.removeProject(projectMatch[1]);
    if (!removed) throw new HttpError(404, 'Project not found.');
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/artifacts' && method === 'POST') {
    const result = await handleUpload(req);
    return sendJson(res, result.duplicate ? 200 : 201, result);
  }

  const artifactDownloadMatch = /^\/artifacts\/([\w.-]+)\/download$/.exec(pathname);
  if (artifactDownloadMatch && method === 'GET') {
    const artifact = store.getArtifact(artifactDownloadMatch[1]);
    if (!artifact) throw new HttpError(404, 'Artifact not found.');
    const filePath = path.resolve(ARTIFACTS_DIR, artifact.id, artifact.filename);
    const root = path.resolve(ARTIFACTS_DIR, artifact.id);
    if (!filePath.startsWith(`${root}${path.sep}`)) throw new HttpError(403, 'Forbidden.');
    let stat;
    try {
      stat = await fsp.stat(filePath);
    } catch {
      throw new HttpError(404, 'Artifact file is missing.');
    }
    res.writeHead(200, {
      'Content-Type': 'application/java-archive',
      'Content-Length': stat.size,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(artifact.filename)}`,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    });
    return new Promise((resolve, reject) => {
      const stream = fs.createReadStream(filePath);
      stream.on('error', reject);
      stream.on('end', resolve);
      stream.pipe(res);
    });
  }

  const artifactMatch = /^\/artifacts\/([\w.-]+)$/.exec(pathname);
  if (artifactMatch && method === 'DELETE') {
    const removed = await store.removeArtifact(artifactMatch[1]);
    if (!removed) throw new HttpError(404, 'Artifact not found.');
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/publish' && method === 'POST') {
    const body = await readJson(req);
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const protocol = forwardedProto || (req.socket.encrypted ? 'https' : 'http');
    const host = req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1';
    // The webhook adapter appends `/api/artifacts/<id>/download`; in the plugin
    // the JSON API lives under /mcpublish-studio, so the base carries the prefix.
    const publicBaseUrl = `${protocol}://${host}/mcpublish-studio`;
    const run = await executePublish(body, { publicBaseUrl });
    return sendJson(res, 200, { run });
  }

  if (pathname === '/export/workflow' && method === 'POST') {
    const body = await readJson(req);
    const content = generateWorkflow({
      project: body.project || {},
      release: body.release || {},
      targets: body.targets || {},
    });
    return sendJson(res, 200, {
      filename: '.github/workflows/mc-publish.yml',
      content,
    });
  }

  const runMatch = /^\/runs\/([\w.-]+)$/.exec(pathname);
  if (runMatch) {
    if (method === 'GET') {
      const run = store.getRun(runMatch[1]);
      if (!run) throw new HttpError(404, 'Run not found.');
      return sendJson(res, 200, { run });
    }
    if (method === 'DELETE') {
      const removed = await store.removeRun(runMatch[1]);
      if (!removed) throw new HttpError(404, 'Run not found.');
      return sendJson(res, 200, { ok: true });
    }
  }

  throw new HttpError(404, 'API route not found.');
}

/**
 * Handle one request whose pathname sits under API_PREFIX.
 * Admission (loopback + authenticated owner peer) is enforced by the caller.
 */
export async function handleApiRequest(req, res, url) {
  try {
    await handle(req, res, url);
  } catch (error) {
    sendError(res, error);
  }
}
