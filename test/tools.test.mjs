import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { makeFabricJar } from './lib/zip-fixture.js';

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'mcpublish-tools-test-'));
process.env.MCP_DATA_DIR = path.join(tmp, 'data');
process.env.DSH_HOME = tmp;
for (const key of ['MODRINTH_TOKEN', 'CURSEFORGE_TOKEN', 'GITHUB_TOKEN', 'HANGAR_TOKEN']) delete process.env[key];

const { store } = await import('../lib/store.js');
await store.init();
const { createToolDefinitions } = await import('../lib/tools.js');
const { resolvePublishTokens } = await import('../lib/operations.js');
const { saveStoredToken, readStoredToken, storedTokenStatus, clearStoredTokens, tokenKey } = await import('../lib/tokens.js');

class MemoryCredentials {
  constructor() {
    this.records = new Map();
  }
  async readRecord(key) {
    const record = this.records.get(key);
    return record ? structuredClone(record) : undefined;
  }
  async modifyRecord(key, mutate) {
    const next = await mutate(this.records.get(key));
    if (next !== undefined) this.records.set(key, next);
    return this.records.get(key);
  }
  async deleteRecord(key) {
    this.records.delete(key);
  }
}

const credentials = new MemoryCredentials();
const defs = createToolDefinitions({
  getServices: () => ({ credentials }),
  getPublicBaseUrl: () => 'http://127.0.0.1:4173/mcpublish-studio',
});
const tool = Object.fromEntries(defs.map((definition) => [definition.name, definition]));
const call = async (name, args) => {
  const result = await tool[name].execute(args);
  assert.equal(typeof result.content, 'string');
  assert.equal(typeof result.isError, 'boolean');
  return { isError: result.isError, data: JSON.parse(result.content) };
};

test.after(async () => {
  await fs.rm(tmp, { recursive: true, force: true });
});

test('registers the expected mcpublish_* tool set with strict schemas', () => {
  assert.deepEqual(defs.map((d) => d.name).sort(), [
    'mcpublish_artifacts',
    'mcpublish_projects',
    'mcpublish_publish',
    'mcpublish_runs',
    'mcpublish_state',
    'mcpublish_workflow',
  ]);
  for (const definition of defs) {
    assert.ok(definition.description.length > 40, `${definition.name} needs a useful description`);
    assert.equal(definition.parameters.type, 'object');
    assert.equal(definition.parameters.additionalProperties, false);
    assert.equal(typeof definition.output.render, 'function');
    assert.equal(definition.output.schema.type, 'object');
  }
  // Tokens must never be model-supplied or model-visible through the publish schema.
  const publishSchema = JSON.stringify(tool.mcpublish_publish.parameters);
  assert.equal(/"token"/.test(publishSchema), false);
  assert.equal(publishSchema.includes('localStorage'), false);
  // dryRun is explicit and required on the publish tool.
  assert.ok(tool.mcpublish_publish.parameters.required.includes('dryRun'));
});

test('mcpublish_state reports workspace and credential presence without secrets', async () => {
  await saveStoredToken({ credentials }, 'modrinth', 'mr-secret-value');
  const { isError, data } = await call('mcpublish_state', { recentRuns: 3 });
  assert.equal(isError, false);
  assert.equal(data.app.name, 'MCPublish Studio');
  assert.equal(data.credentials.stored.modrinth, true);
  assert.equal(data.credentials.stored.github, false);
  assert.equal(data.credentials.env.modrinth, false);
  assert.deepEqual(data.projects, []);
  assert.equal(data.artifactsTotal, 0);
  const text = JSON.stringify(data);
  assert.equal(text.includes('mr-secret-value'), false);
  // The status surface only exposes booleans.
  assert.deepEqual(await storedTokenStatus({ credentials }), { modrinth: true, curseforge: false, github: false, hangar: false, webhook: false });
  assert.equal(tokenKey('modrinth'), 'dsh-mcpublish-studio/modrinth-token');
});

test('mcpublish_projects creates, partially updates, lists and deletes', async () => {
  const created = await call('mcpublish_projects', {
    action: 'save',
    name: 'Cool Mod',
    modrinthId: 'cool-mod',
    githubRepo: 'demo/cool-mod',
    defaultLoaders: ['Fabric'],
    defaultGameVersions: ['1.21.1'],
  });
  assert.equal(created.isError, false);
  assert.equal(created.data.created, true);
  const id = created.data.project.id;
  assert.deepEqual(created.data.project.defaultLoaders, ['fabric']);

  const updated = await call('mcpublish_projects', { action: 'save', id, description: 'Updated note' });
  assert.equal(updated.isError, false);
  assert.equal(updated.data.created, false);
  assert.equal(updated.data.project.name, 'Cool Mod');
  assert.equal(updated.data.project.modrinthId, 'cool-mod');
  assert.equal(updated.data.project.description, 'Updated note');

  const listed = await call('mcpublish_projects', { action: 'list' });
  assert.equal(listed.data.projects.length, 1);

  const invalid = await call('mcpublish_projects', { action: 'save', name: '  ' });
  assert.equal(invalid.isError, true);
  assert.match(invalid.data.error, /name/i);

  const missing = await call('mcpublish_projects', { action: 'delete', id: 'prj_missing' });
  assert.equal(missing.isError, true);

  const removed = await call('mcpublish_projects', { action: 'delete', id });
  assert.equal(removed.isError, false);
  assert.equal((await call('mcpublish_projects', { action: 'list' })).data.projects.length, 0);
});

test('mcpublish_artifacts imports a local jar, inspects, deduplicates and deletes', async () => {
  const jarPath = path.join(tmp, 'coolmod-1.2.3.jar');
  await fs.writeFile(jarPath, makeFabricJar());

  const imported = await call('mcpublish_artifacts', { action: 'import', path: jarPath });
  assert.equal(imported.isError, false);
  assert.equal(imported.data.duplicate, false);
  const artifact = imported.data.artifact;
  assert.equal(artifact.filename, 'coolmod-1.2.3.jar');
  assert.equal(artifact.version, '1.2.3');
  assert.equal(artifact.projectName, 'Cool Mod');
  assert.deepEqual(artifact.loaders, ['fabric']);
  assert.ok(artifact.metadata.gameVersions.includes('1.20.1'));

  const again = await call('mcpublish_artifacts', { action: 'import', path: jarPath, filename: 'renamed.jar' });
  assert.equal(again.isError, false);
  assert.equal(again.data.duplicate, true);
  assert.equal(again.data.artifact.id, artifact.id);

  const relative = await call('mcpublish_artifacts', { action: 'import', path: 'relative.jar' });
  assert.equal(relative.isError, true);
  assert.match(relative.data.error, /absolute/i);
  const missing = await call('mcpublish_artifacts', { action: 'import', path: path.join(tmp, 'nope.jar') });
  assert.equal(missing.isError, true);

  const inspected = await call('mcpublish_artifacts', { action: 'inspect', id: artifact.id });
  assert.equal(inspected.isError, false);
  assert.equal(inspected.data.artifact.hashes.sha256.length, 64);
  assert.equal(inspected.data.artifact.metadata.modId, 'coolmod');

  const listed = await call('mcpublish_artifacts', { action: 'list' });
  assert.equal(listed.data.total, 1);
  assert.equal(listed.data.artifacts[0].id, artifact.id);
});

test('mcpublish_workflow returns the committed workflow text and never writes files', async () => {
  const result = await call('mcpublish_workflow', {
    release: { name: 'Cool Mod', version: '1.2.3', gameVersions: ['1.20.1'], loaders: ['fabric'] },
    targets: { modrinth: { enabled: true, projectId: 'cool-mod' }, hangar: { enabled: true, slug: 'demo/cool' } },
  });
  assert.equal(result.isError, false);
  assert.equal(result.data.filename, '.github/workflows/mc-publish.yml');
  assert.match(result.data.content, /Kir-Antipov\/mc-publish@v3\.3/);
  assert.match(result.data.content, /modrinth-id: cool-mod/);
  assert.match(result.data.content, /Hangar is not supported/);
});

test('mcpublish_publish dry run uses stored credentials on the host, keeps them out of the result, and records a run', async () => {
  const artifact = store.data.artifacts[0];
  const result = await call('mcpublish_publish', {
    dryRun: true,
    artifactIds: [artifact.id],
    release: { name: 'Cool Mod', version: '1.2.3', gameVersions: ['1.20.1'], loaders: ['fabric'] },
    targets: { modrinth: { enabled: true, projectId: 'cool-mod' } },
  });
  assert.equal(result.isError, false);
  assert.equal(result.data.status, 'dry-run');
  assert.equal(result.data.dryRun, true);
  assert.equal(result.data.results[0].platform, 'modrinth');
  assert.equal(result.data.results[0].status, 'dry-run');
  assert.ok(result.data.logs.length > 0);
  assert.equal(result.data.logCount >= result.data.logs.length, true);
  // The stored token must never appear in the run record or tool output.
  const text = JSON.stringify(result.data);
  assert.equal(text.includes('mr-secret-value'), false);
  assert.equal(text.includes('token'), false);
  // The stored record resolved on the host for the enabled platform.
  const tokens = await resolvePublishTokens({ tokens: { modrinth: '' }, targets: { modrinth: { enabled: true } } }, { credentials });
  assert.equal(tokens.modrinth, 'mr-secret-value');
});

test('mcpublish_publish reports validation failures as tool errors with issues', async () => {
  const artifact = store.data.artifacts[0];
  const result = await call('mcpublish_publish', {
    dryRun: true,
    artifactIds: [artifact.id],
    release: { name: 'Cool Mod', version: '1.2.3', gameVersions: ['1.20.1'], loaders: ['fabric'] },
    targets: { modrinth: { enabled: true, projectId: '' } },
  });
  assert.equal(result.isError, true);
  assert.ok(Array.isArray(result.data.issues));
  assert.match(result.data.issues.join('\n'), /Modrinth/i);

  const noTarget = await call('mcpublish_publish', {
    dryRun: true,
    artifactIds: [artifact.id],
    targets: {},
  });
  assert.equal(noTarget.isError, true);
});

test('mcpublish_runs lists, reads and deletes run records', async () => {
  const listed = await call('mcpublish_runs', { action: 'list', limit: 5 });
  assert.equal(listed.isError, false);
  assert.equal(listed.data.total, 1);
  const id = listed.data.runs[0].id;
  assert.equal(listed.data.runs[0].status, 'dry-run');
  assert.equal(listed.data.runs[0].results[0].platform, 'modrinth');

  const filtered = await call('mcpublish_runs', { action: 'list', status: 'success' });
  assert.equal(filtered.data.total, 0);

  const got = await call('mcpublish_runs', { action: 'get', id });
  assert.equal(got.isError, false);
  assert.equal(got.data.run.id, id);
  assert.ok(got.data.run.logs.length > 0);

  const missingGet = await call('mcpublish_runs', { action: 'get' });
  assert.equal(missingGet.isError, true);

  const deleted = await call('mcpublish_runs', { action: 'delete', id });
  assert.equal(deleted.isError, false);
  assert.equal((await call('mcpublish_runs', { action: 'list' })).data.total, 0);
});

test('credential records round-trip, override empty inputs, and env fallback still works', async () => {
  await clearStoredTokens({ credentials });
  assert.equal(await readStoredToken({ credentials }, 'github'), '');
  const tokens = await resolvePublishTokens({ tokens: { github: '' }, targets: {} }, { credentials });
  assert.equal(tokens.github, undefined);

  process.env.GITHUB_TOKEN = 'gh-env-token';
  try {
    const fromEnv = await resolvePublishTokens({ tokens: { github: '' }, targets: {} }, { credentials });
    assert.equal(fromEnv.github, 'gh-env-token');
    await saveStoredToken({ credentials }, 'github', 'gh-stored-token');
    const fromStore = await resolvePublishTokens({ tokens: { github: '' }, targets: {} }, { credentials });
    assert.equal(fromStore.github, 'gh-stored-token');
    const explicit = await resolvePublishTokens({ tokens: { github: 'gh-explicit' }, targets: {} }, { credentials });
    assert.equal(explicit.github, 'gh-explicit');
    // Empty value removes the record and falls back to the environment.
    await saveStoredToken({ credentials }, 'github', '');
    assert.equal(await readStoredToken({ credentials }, 'github'), '');
    assert.equal((await resolvePublishTokens({ tokens: {}, targets: {} }, { credentials })).github, 'gh-env-token');
    // Without a credentials service host-stored tokens read as absent.
    assert.equal(await readStoredToken(undefined, 'github'), '');
    await assert.rejects(() => saveStoredToken(undefined, 'github', 'x'), /credentials service is unavailable/i);
  } finally {
    delete process.env.GITHUB_TOKEN;
  }
  await clearStoredTokens({ credentials });
});
