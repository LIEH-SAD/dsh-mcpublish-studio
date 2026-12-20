import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProject, defaultForm, validateDraft, tokenOptional } from '../client-src/store.js';

const artifact = { id: 'art_1', filename: 'a.jar', metadata: {} };

function draftWith(overrides = {}) {
  return {
    ...defaultForm(),
    version: '1.0.0',
    loaders: ['fabric'],
    gameVersions: ['1.20.1'],
    artifactIds: ['art_1'],
    primaryArtifactId: 'art_1',
    ...overrides,
  };
}

test('applyProject replaces project-mapped destinations instead of merging them', () => {
  const base = draftWith({
    name: 'Old',
    loaders: ['fabric', 'forge'],
    gameVersions: ['1.19.2'],
    targets: {
      ...defaultForm().targets,
      modrinth: { enabled: true, projectId: 'old-project', token: 'mr-token' },
      curseforge: { enabled: true, projectId: '123', token: '' },
      hangar: { enabled: true, slug: 'old/slug', token: '', channel: 'Release' },
      webhook: { enabled: true, url: 'https://example.test/hook', token: 'wh-token' },
    },
  });
  const projectB = {
    id: 'prj_b',
    name: 'New',
    modrinthId: '',
    curseforgeId: '',
    githubRepo: 'new/repo',
    hangarSlug: '',
    defaultLoaders: ['neoforge'],
    defaultGameVersions: ['1.21.1'],
  };
  const next = applyProject(base, projectB);
  assert.equal(next.projectId, 'prj_b');
  assert.equal(next.name, 'New');
  assert.deepEqual(next.loaders, ['neoforge']);
  assert.deepEqual(next.gameVersions, ['1.21.1']);
  assert.equal(next.targets.modrinth.enabled, false);
  assert.equal(next.targets.modrinth.projectId, '');
  assert.equal(next.targets.modrinth.token, 'mr-token');
  assert.equal(next.targets.curseforge.enabled, false);
  assert.equal(next.targets.curseforge.projectId, '');
  assert.equal(next.targets.hangar.enabled, false);
  assert.equal(next.targets.hangar.slug, '');
  assert.equal(next.targets.github.enabled, true);
  assert.equal(next.targets.github.repo, 'new/repo');
  assert.equal(next.targets.github.tag, '');
  // The custom webhook is not mapped by projects and stays as configured.
  assert.equal(next.targets.webhook.enabled, true);
  assert.equal(next.targets.webhook.url, 'https://example.test/hook');
  assert.equal(next.targets.webhook.token, 'wh-token');
  // Input draft must not be mutated.
  assert.equal(base.targets.modrinth.enabled, true);
  assert.equal(base.name, 'Old');
});

test('applyProject disables every mapped destination when the project maps none', () => {
  const base = draftWith({
    targets: {
      ...defaultForm().targets,
      modrinth: { enabled: true, projectId: 'x', token: '' },
      github: { enabled: true, repo: 'a/b', tag: 'v1', commitish: '', token: '', draft: false, prerelease: false, updateExisting: true },
    },
  });
  const next = applyProject(base, { id: 'prj_empty', name: 'Empty' });
  for (const platform of ['modrinth', 'curseforge', 'github', 'hangar']) {
    assert.equal(next.targets[platform].enabled, false, `${platform} should be disabled`);
  }
  assert.deepEqual(next.loaders, []);
  assert.deepEqual(next.gameVersions, []);
});

test('a webhook without a bearer token is publishable live; other platforms still require tokens', () => {
  assert.equal(tokenOptional('webhook'), true);
  assert.equal(tokenOptional('modrinth'), false);
  const webhookOnly = draftWith({
    targets: {
      ...defaultForm().targets,
      webhook: { enabled: true, url: 'https://example.test/hook', token: '' },
    },
  });
  assert.deepEqual(validateDraft(webhookOnly, [artifact], {}, {}, (key) => key), []);

  const modrinth = draftWith({
    targets: {
      ...defaultForm().targets,
      modrinth: { enabled: true, projectId: 'cool-mod', token: '' },
    },
  });
  const issues = validateDraft(modrinth, [artifact], {}, {}, (key, params) => `${key}:${params?.platform || ''}`);
  assert.ok(issues.some((issue) => issue.startsWith('validation.missingToken')));
  // A token from settings satisfies the check.
  assert.deepEqual(validateDraft(modrinth, [artifact], { modrinth: 'mr-token' }, {}, (key) => key), []);
});

test('hub targets still require a project identifier', () => {
  const modrinth = draftWith({
    targets: {
      ...defaultForm().targets,
      modrinth: { enabled: true, projectId: '', token: 'mr-token' },
    },
  });
  const issues = validateDraft(modrinth, [artifact], {}, {}, (key) => key);
  assert.ok(issues.includes('validation.modrinthProject'));
});
