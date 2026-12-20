import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import fsp from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeFabricJar } from './lib/zip-fixture.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mcpublish-dsh-test-'));
process.env.MCP_DATA_DIR = dataDir;
process.env.DSH_HOME = path.dirname(dataDir);

const { API_PREFIX, handleApiRequest } = await import('../lib/routes.js');
const { store } = await import('../lib/store.js');
await store.init();

let baseUrl;
let server;
test.before(async () => {
  server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith(API_PREFIX)) {
      res.writeHead(404).end();
      return;
    }
    await handleApiRequest(req, res, url);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(dataDir, { recursive: true, force: true });
});

async function call(method, suffix, body, headers = {}) {
  const response = await fetch(`${baseUrl}${API_PREFIX}${suffix}`, {
    method,
    headers: {
      ...(body !== undefined && !Buffer.isBuffer(body) ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: response.status, json, text };
}

test('GET /state returns an empty workspace with app metadata', async () => {
  const { status, json } = await call('GET', '/state');
  assert.equal(status, 200);
  assert.equal(json.app.name, 'MCPublish Studio');
  assert.equal(json.app.dataDir, dataDir);
  assert.equal(json.app.version, '0.2.0');
  assert.deepEqual(json.projects, []);
  assert.deepEqual(json.artifacts, []);
  assert.deepEqual(json.runs, []);
  assert.equal(json.envTokens.modrinth, Boolean(process.env.MODRINTH_TOKEN));
});

test('projects can be created, updated and deleted', async () => {
  const created = await call('POST', '/projects', { name: 'Cool Mod', modrinthId: 'cool-mod', defaultLoaders: ['Fabric'], defaultGameVersions: ['1.20.1'] });
  assert.equal(created.status, 201);
  const id = created.json.project.id;
  assert.equal(created.json.project.slug, 'cool-mod');
  assert.deepEqual(created.json.project.defaultLoaders, ['fabric']);

  const updated = await call('POST', '/projects', { id, name: 'Cool Mod 2', description: 'hello' });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.project.createdAt, created.json.project.createdAt);
  assert.equal(updated.json.project.name, 'Cool Mod 2');

  const missing = await call('POST', '/projects', { id: 'prj_missing', name: 'x' });
  assert.equal(missing.status, 404);

  const state = await call('GET', '/state');
  assert.equal(state.json.projects.length, 1);

  const removed = await call('DELETE', `/projects/${id}`);
  assert.equal(removed.status, 200);
  assert.equal((await call('GET', '/state')).json.projects.length, 0);
  assert.equal((await call('DELETE', `/projects/${id}`)).status, 404);
});

test('artifact upload parses Fabric metadata, deduplicates and downloads', async () => {
  const jar = makeFabricJar();
  const uploaded = await call('POST', '/artifacts', jar, {
    'Content-Type': 'application/octet-stream',
    'X-Filename': encodeURIComponent('coolmod-1.2.3.jar'),
  });
  assert.equal(uploaded.status, 201);
  const artifact = uploaded.json.artifact;
  assert.equal(uploaded.json.duplicate, false);
  assert.equal(artifact.filename, 'coolmod-1.2.3.jar');
  assert.equal(artifact.metadata.version, '1.2.3');
  assert.equal(artifact.metadata.projectName, 'Cool Mod');
  assert.deepEqual(artifact.metadata.loaders, ['fabric']);
  assert.ok(artifact.metadata.gameVersions.includes('1.20.1'));
  assert.ok(artifact.hashes.sha256);
  assert.equal(artifact.storedPath, undefined);

  const duplicate = await call('POST', '/artifacts', jar, {
    'Content-Type': 'application/octet-stream',
    'X-Filename': encodeURIComponent('copy.jar'),
  });
  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.json.duplicate, true);
  assert.equal(duplicate.json.artifact.id, artifact.id);

  const download = await fetch(`${baseUrl}${API_PREFIX}/artifacts/${artifact.id}/download`);
  assert.equal(download.status, 200);
  const bytes = Buffer.from(await download.arrayBuffer());
  assert.equal(bytes.length, jar.length);
  assert.ok(bytes.equals(jar));

  const emptied = await call('POST', '/artifacts', Buffer.alloc(0), {
    'Content-Type': 'application/octet-stream',
    'X-Filename': 'empty.jar',
  });
  assert.equal(emptied.status, 400);
});

test('workflow export reflects the posted release', async () => {
  const { status, json } = await call('POST', '/export/workflow', {
    release: { name: 'Cool Mod', version: '2.0.0', gameVersions: ['1.20.1'], loaders: ['fabric'], versionType: 'release' },
    targets: { modrinth: { enabled: true, projectId: 'cool-mod' }, hangar: { enabled: true, slug: 'a/b' } },
  });
  assert.equal(status, 200);
  assert.equal(json.filename, '.github/workflows/mc-publish.yml');
  assert.match(json.content, /Kir-Antipov\/mc-publish@v3\.3/);
  assert.match(json.content, /version: 2\.0\.0/);
  assert.match(json.content, /modrinth-id: cool-mod/);
  assert.match(json.content, /Hangar is not supported/);
});

test('dry-run publish validates the plan, records a run and never calls the network', async () => {
  const state = (await call('GET', '/state')).json;
  const artifact = state.artifacts[0];
  assert.ok(artifact, 'artifact from the previous test should exist');

  const payload = {
    artifactIds: [artifact.id],
    primaryArtifactId: artifact.id,
    dryRun: true,
    release: { name: 'Cool Mod', version: '1.2.3', gameVersions: ['1.20.1'], loaders: ['fabric'], versionType: 'release' },
    targets: { modrinth: { enabled: true, projectId: 'cool-mod' }, curseforge: { enabled: false } },
  };
  const { status, json } = await call('POST', '/publish', payload);
  assert.equal(status, 200);
  assert.equal(json.run.status, 'dry-run');
  assert.equal(json.run.dryRun, true);
  assert.equal(json.run.results[0].platform, 'modrinth');
  assert.equal(json.run.results[0].status, 'dry-run');
  assert.ok(json.run.logs.length > 0);
  assert.ok(json.run.finishedAt);

  const stateAfter = (await call('GET', '/state')).json;
  assert.equal(stateAfter.runs.length, 1);
  assert.equal(stateAfter.runs[0].id, json.run.id);
  assert.equal(stateAfter.runs[0].targets[0].token, undefined);

  const invalid = await call('POST', '/publish', { ...payload, targets: {} });
  assert.equal(invalid.status, 400);
  assert.match(invalid.json.error, /target/i);

  const badPayload = await call('POST', '/publish', { ...payload, release: { ...payload.release, version: '' } });
  assert.equal(badPayload.status, 400);
  assert.match(badPayload.json.error, /version/i);

  const missingProject = await call('POST', '/publish', {
    ...payload,
    targets: { modrinth: { enabled: true, projectId: '' } },
  });
  assert.equal(missingProject.status, 400);
  assert.ok(Array.isArray(missingProject.json.details.issues));
  assert.match(missingProject.json.details.issues.join('\n'), /Modrinth/i);

  const fetched = await call('GET', `/runs/${json.run.id}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.json.run.id, json.run.id);

  const deleted = await call('DELETE', `/runs/${json.run.id}`);
  assert.equal(deleted.status, 200);
  assert.equal((await call('GET', `/runs/${json.run.id}`)).status, 404);
});

test('deleting an artifact removes its stored file and index entry', async () => {
  const state = (await call('GET', '/state')).json;
  const artifact = state.artifacts[0];
  const removed = await call('DELETE', `/artifacts/${artifact.id}`);
  assert.equal(removed.status, 200);
  const after = (await call('GET', '/state')).json;
  assert.equal(after.artifacts.length, 0);
  assert.equal(fsp.existsSync(path.join(dataDir, 'artifacts', artifact.id)), false);
  assert.equal((await call('GET', `/artifacts/${artifact.id}/download`)).status, 404);
});

test('unknown API routes and methods answer JSON errors', async () => {
  const missing = await call('GET', '/nope');
  assert.equal(missing.status, 404);
  assert.match(missing.json.error, /not found/i);
  const wrongMethod = await call('PATCH', '/state');
  assert.equal(wrongMethod.status, 404);
});

test('state survives a fresh store instance (persistence on disk)', async () => {
  await call('POST', '/projects', { name: 'Persisted Mod' });
  const raw = JSON.parse(await fs.readFile(path.join(dataDir, 'store.json'), 'utf8'));
  assert.equal(raw.projects.length, 1);
  assert.equal(raw.projects[0].name, 'Persisted Mod');
  const { Store } = await import('../lib/store.js');
  const fresh = new Store();
  // Store paths are module-level, so a fresh instance reads the same data dir.
  await fresh.init();
  assert.equal(fresh.data.projects[0].name, 'Persisted Mod');
});
