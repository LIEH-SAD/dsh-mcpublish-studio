import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { ARTIFACTS_DIR, MAX_JSON_BODY, MAX_UPLOAD } from './config.js';
import { HttpError } from './errors.js';
import { store } from './store.js';
import {
  deleteArtifact,
  deleteProject,
  deleteRun,
  exportWorkflow,
  getRun,
  importArtifactBuffer,
  runPublish,
  saveProject,
  workspaceState,
} from './operations.js';
import { clearStoredTokens, saveStoredToken, storedTokenStatus, TOKEN_PLATFORMS } from './tokens.js';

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

async function handleUpload(req) {
  const declared = Number(req.headers['content-length'] || 0);
  if (declared > MAX_UPLOAD) {
    throw new HttpError(413, `File is too large. Limit is ${Math.round(MAX_UPLOAD / 1024 / 1024)} MiB.`);
  }
  let buffer;
  try {
    buffer = await readBody(req, MAX_UPLOAD);
  } catch (error) {
    req.resume();
    throw error;
  }
  return importArtifactBuffer(buffer, decodeFilename(req.headers['x-filename']) || 'artifact.jar');
}

async function handle(req, res, url, services) {
  const pathname = url.pathname.slice(API_PREFIX.length) || '/';
  const method = req.method || 'GET';

  if (pathname === '/state' && method === 'GET') {
    return sendJson(res, 200, await workspaceState(services));
  }

  if (pathname === '/tokens') {
    if (method === 'GET') {
      return sendJson(res, 200, { stored: await storedTokenStatus(services) });
    }
    if (method === 'PUT') {
      const body = await readJson(req);
      const input = body && typeof body === 'object' && body.tokens && typeof body.tokens === 'object' ? body.tokens : {};
      for (const [platform, value] of Object.entries(input)) {
        if (!TOKEN_PLATFORMS.includes(platform)) throw new HttpError(400, `Unsupported token platform: ${platform}`);
        await saveStoredToken(services, platform, typeof value === 'string' ? value : '');
      }
      return sendJson(res, 200, { stored: await storedTokenStatus(services) });
    }
    if (method === 'DELETE') {
      await clearStoredTokens(services);
      return sendJson(res, 200, { stored: await storedTokenStatus(services) });
    }
    throw new HttpError(405, 'Method not allowed.');
  }

  if (pathname === '/projects' && method === 'POST') {
    const body = await readJson(req);
    const { project, created } = await saveProject(body);
    return sendJson(res, created ? 201 : 200, { project });
  }

  const projectMatch = /^\/projects\/([\w.-]+)$/.exec(pathname);
  if (projectMatch && method === 'DELETE') {
    return sendJson(res, 200, await deleteProject(projectMatch[1]));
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
    return sendJson(res, 200, await deleteArtifact(artifactMatch[1]));
  }

  if (pathname === '/publish' && method === 'POST') {
    const body = await readJson(req);
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const protocol = forwardedProto || (req.socket.encrypted ? 'https' : 'http');
    const host = req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1';
    // The webhook adapter appends `/api/artifacts/<id>/download`; in the plugin
    // the JSON API lives under /mcpublish-studio, so the base carries the prefix.
    const publicBaseUrl = `${protocol}://${host}/mcpublish-studio`;
    const run = await runPublish(body, { publicBaseUrl, services });
    return sendJson(res, 200, { run });
  }

  if (pathname === '/export/workflow' && method === 'POST') {
    const body = await readJson(req);
    return sendJson(res, 200, exportWorkflow(body));
  }

  const runMatch = /^\/runs\/([\w.-]+)$/.exec(pathname);
  if (runMatch) {
    if (method === 'GET') return sendJson(res, 200, { run: getRun(runMatch[1]) });
    if (method === 'DELETE') return sendJson(res, 200, await deleteRun(runMatch[1]));
  }

  throw new HttpError(404, 'API route not found.');
}

/**
 * Handle one request whose pathname sits under API_PREFIX.
 * Admission (loopback + authenticated owner peer) is enforced by the caller.
 * `services` supplies optional host services (currently `credentials`).
 */
export async function handleApiRequest(req, res, url, services) {
  try {
    await handle(req, res, url, services);
  } catch (error) {
    sendError(res, error);
  }
}
