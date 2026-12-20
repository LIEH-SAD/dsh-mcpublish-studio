// Server-render smoke harness. Bundled by test/client.test.mjs with esbuild and
// run in Node: catches component-level runtime errors and missing copy keys
// without needing a browser.
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { App } from '../client-src/app.jsx';
import { setLocale } from '../client-src/i18n.js';
import { OverviewView } from '../client-src/views/overview.jsx';
import { ReleaseView } from '../client-src/views/release.jsx';
import { ProjectsView } from '../client-src/views/projects.jsx';
import { ArtifactsView } from '../client-src/views/artifacts.jsx';
import { RunsView } from '../client-src/views/runs.jsx';
import { SettingsView } from '../client-src/views/settings.jsx';
import { RunDetailModal, RunResultPanel } from '../client-src/shared.jsx';
import { defaultForm } from '../client-src/store.js';

const artifact = {
  id: 'art_1',
  filename: 'coolmod-1.2.3.jar',
  size: 20480,
  createdAt: '2026-12-20T02:00:00.000Z',
  hashes: { sha256: 'abcdef0123456789abcdef0123456789', md5: 'abc', sha1: 'def', sha512: 'ghi' },
  metadata: {
    projectName: 'Cool Mod',
    modId: 'coolmod',
    version: '1.2.3',
    source: 'fabric.mod.json',
    kind: 'mod',
    confidence: 'high',
    loaders: ['fabric', 'quilt'],
    gameVersions: ['1.20.1', '1.20.2'],
  },
};

const run = {
  id: 'run_abc123',
  createdAt: '2026-12-20T02:10:00.000Z',
  finishedAt: '2026-12-20T02:10:04.000Z',
  status: 'success',
  dryRun: false,
  release: { name: 'Cool Mod', version: '1.2.3', versionType: 'release', gameVersions: ['1.20.1'], loaders: ['fabric'], changelog: '# Hello\n\n- item one\n- **bold** and `code`' },
  targets: [{ platform: 'modrinth', projectId: 'cool-mod' }, { platform: 'github', repo: 'a/b' }],
  artifacts: [{ id: 'art_1', filename: 'coolmod-1.2.3.jar', primary: true, hashes: artifact.hashes }],
  results: [
    { platform: 'modrinth', label: 'Modrinth', status: 'success', message: 'Version published.', url: 'https://modrinth.com/mod/cool-mod/version/1.2.3', files: [{ artifact: 'coolmod-1.2.3.jar', status: 'success' }] },
    { platform: 'github', label: 'GitHub Releases', status: 'failed', message: 'Rate limited.', files: [] },
  ],
  logs: [
    { at: '2026-12-20T02:10:00.000Z', level: 'info', message: 'Publish started for Cool Mod (v1.2.3).' },
    { at: '2026-12-20T02:10:02.000Z', level: 'success', message: 'Modrinth: Version published.' },
    { at: '2026-12-20T02:10:04.000Z', level: 'error', message: 'GitHub Releases failed: Rate limited.' },
  ],
};

const server = {
  app: { name: 'MCPublish Studio', version: '0.1.0', maxUpload: 209715200, node: 'v24.0.0', dataDir: 'C:/Users/demo/.dsh/mcpublish-studio' },
  envTokens: { modrinth: false, curseforge: true, github: false, hangar: false },
  storedTokens: { modrinth: true, curseforge: false, github: false, hangar: false, webhook: false },
  projects: [
    {
      id: 'prj_1',
      name: 'Cool Mod',
      slug: 'cool-mod',
      description: 'A test mod.',
      modrinthId: 'cool-mod',
      curseforgeId: '',
      githubRepo: 'demo/cool-mod',
      hangarSlug: '',
      defaultLoaders: ['fabric'],
      defaultGameVersions: ['1.20.1'],
      createdAt: '2026-12-19T02:00:00.000Z',
      updatedAt: '2026-12-20T02:00:00.000Z',
    },
  ],
  artifacts: [artifact],
  runs: [run, { ...run, id: 'run_dry', status: 'dry-run', dryRun: true, results: [{ platform: 'modrinth', label: 'Modrinth', status: 'dry-run', message: 'Validated.', files: [] }] }],
  createdAt: '2026-12-19T00:00:00.000Z',
};

function makeApp() {
  const draft = {
    ...defaultForm(),
    projectId: 'prj_1',
    name: 'Cool Mod',
    version: '1.2.3',
    gameVersions: ['1.20.1'],
    loaders: ['fabric'],
    changelog: '# Cool Mod 1.2.3\n\n- Added **new** blocks\n- Fixed `crash`\n\n> note',
    artifactIds: ['art_1'],
    primaryArtifactId: 'art_1',
    targets: {
      ...defaultForm().targets,
      modrinth: { enabled: true, projectId: 'cool-mod', token: '' },
      github: { enabled: false, repo: 'demo/cool-mod', tag: '', commitish: '', token: '', draft: false, prerelease: false, updateExisting: true },
    },
  };
  return {
    server,
    draft,
    tokens: { modrinth: '' },
    prefs: { rememberTokens: true },
    tab: 'overview',
    publishing: false,
    lastRun: run,
    publishError: { message: 'Preflight check failed.', issues: ['Modrinth: Project ID is required.'] },
    uploads: [{ id: 'u1', name: 'another.jar', percent: 42 }],
    setDraft: () => {},
    setTokens: () => {},
    setPrefs: () => {},
    setTab: () => {},
    notify: () => {},
    confirm: async () => false,
    refresh: async () => server,
    uploadFiles: async () => {},
    useArtifact: () => {},
    publish: async () => {},
    resetDraft: () => {},
    resetLocal: () => {},
    openRunDetail: () => {},
  };
}

export function render(locale) {
  setLocale(locale);
  const app = makeApp();
  const out = {};
  for (const [name, View] of Object.entries({ overview: OverviewView, release: ReleaseView, projects: ProjectsView, artifacts: ArtifactsView, runs: RunsView, settings: SettingsView })) {
    out[name] = renderToStaticMarkup(React.createElement(View, { app }));
  }
  out.runResult = renderToStaticMarkup(React.createElement(RunResultPanel, { run, onOpen: () => {} }));
  out.runDetail = renderToStaticMarkup(React.createElement(RunDetailModal, { run, onClose: () => {} }));
  out.app = renderToStaticMarkup(React.createElement(App));
  return out;
}
