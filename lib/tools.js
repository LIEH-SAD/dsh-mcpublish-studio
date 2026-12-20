/**
 * Agent-facing tools for MCPublish Studio. Every tool calls the same Host
 * operations as the settings UI (`operations.js`); nothing is re-implemented
 * here except argument shaping and compact result summaries.
 */
import { store } from './store.js';
import {
  artifactSummary,
  deleteArtifact,
  deleteProject,
  deleteRun,
  exportWorkflow,
  getRun,
  importArtifactFile,
  listRuns,
  runPublish,
  runSummary,
  saveProject,
  workspaceState,
} from './operations.js';

const str = (description) => ({ type: 'string', description });
const strArray = (description, extra = {}) => ({ type: 'array', items: { type: 'string' }, description, ...extra });

const RELEASE_PROPERTIES = {
  name: str('Release title. Defaults to the artifact project name, or "Version <version>".'),
  version: str('Release version such as "1.2.3".'),
  versionType: { type: 'string', enum: ['release', 'beta', 'alpha'], description: 'Channel; defaults to "release".' },
  gameVersions: strArray('Minecraft versions such as ["1.21.1"].'),
  loaders: strArray('Loaders or platforms such as ["fabric"].'),
  changelog: str('Markdown changelog.'),
  featured: { type: 'boolean', description: 'Request featured placement on Modrinth.' },
  dependencies: {
    type: 'array',
    description: 'Modrinth version dependencies.',
    items: {
      type: 'object',
      properties: {
        projectId: str('Dependency project ID.'),
        versionId: str('Optional dependency version ID.'),
        type: { type: 'string', enum: ['required', 'optional', 'incompatible', 'embedded'] },
      },
      additionalProperties: false,
    },
  },
};

const TARGETS_SCHEMA = {
  type: 'object',
  description: 'Destinations keyed by platform. Only entries with enabled=true are published.',
  properties: {
    modrinth: {
      type: 'object',
      properties: { enabled: { type: 'boolean' }, projectId: str('Modrinth project slug or ID.') },
      required: ['enabled'],
      additionalProperties: false,
    },
    curseforge: {
      type: 'object',
      properties: { enabled: { type: 'boolean' }, projectId: str('Numeric CurseForge project ID.') },
      required: ['enabled'],
      additionalProperties: false,
    },
    github: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        repo: str('Repository as owner/repo.'),
        tag: str('Release tag; defaults to v<version>.'),
        commitish: str('Optional target commitish.'),
        draft: { type: 'boolean' },
        prerelease: { type: 'boolean' },
        updateExisting: { type: 'boolean', description: 'Update an existing release for the same tag (default true).' },
      },
      required: ['enabled'],
      additionalProperties: false,
    },
    hangar: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        slug: str('Hangar project slug, e.g. "Author/Project".'),
        channel: { type: 'string', enum: ['Release', 'Snapshot', 'Beta', 'Alpha'], description: 'Existing channel in the Hangar project; omit to map automatically.' },
      },
      required: ['enabled'],
      additionalProperties: false,
    },
    webhook: {
      type: 'object',
      properties: { enabled: { type: 'boolean' }, url: str('http(s) endpoint URL.') },
      required: ['enabled'],
      additionalProperties: false,
    },
  },
  additionalProperties: false,
};

const PUBLISH_KEYS = ['modrinth', 'curseforge', 'github', 'hangar', 'webhook'];
const PUBLISH_TARGET_KEYS = {
  modrinth: ['enabled', 'projectId'],
  curseforge: ['enabled', 'projectId'],
  github: ['enabled', 'repo', 'tag', 'commitish', 'draft', 'prerelease', 'updateExisting'],
  hangar: ['enabled', 'slug', 'channel'],
  webhook: ['enabled', 'url'],
};
const RELEASE_KEYS = ['name', 'version', 'versionType', 'gameVersions', 'loaders', 'changelog', 'featured', 'dependencies'];

function pick(source, keys) {
  const out = {};
  if (!source || typeof source !== 'object') return out;
  for (const key of keys) if (source[key] !== undefined) out[key] = source[key];
  return out;
}

function pickTargets(targets) {
  const out = {};
  for (const platform of PUBLISH_KEYS) {
    const target = targets?.[platform];
    if (target && typeof target === 'object') out[platform] = pick(target, PUBLISH_TARGET_KEYS[platform]);
  }
  return out;
}

export function createToolDefinitions({ getServices, getPublicBaseUrl }) {
  const output = {
    schema: {
      type: 'object',
      properties: { content: { type: 'string' }, isError: { type: 'boolean' } },
      required: ['content', 'isError'],
      additionalProperties: false,
    },
    render: (_args, value) => [{ type: 'text', text: value.content }],
  };

  const build = (name, description, properties, required, run, extra = {}) => ({
    name,
    description,
    parameters: { type: 'object', properties, required, additionalProperties: false },
    output,
    async execute(args) {
      try {
        return { content: JSON.stringify(await run(args && typeof args === 'object' ? args : {})), isError: false };
      } catch (error) {
        const payload = { error: error?.message || String(error) };
        if (Array.isArray(error?.details?.issues)) payload.issues = error.details.issues;
        if (error?.details && !Array.isArray(error.details.issues)) payload.details = error.details;
        return { content: JSON.stringify(payload), isError: true };
      }
    },
    ...extra,
  });

  return [
    build(
      'mcpublish_state',
      'Inspect the MCPublish Studio workspace: which platforms have credentials ready (stored or environment; values are never returned), saved projects with their platform IDs, the artifact library, and recent release runs. Call this first to gather project IDs, artifactIds and platform targets before publishing.',
      {
        recentRuns: { type: 'integer', minimum: 0, maximum: 50, description: 'Number of recent runs to include (default 5; 0 omits runs).' },
      },
      [],
      async (args) => {
        const state = await workspaceState(getServices());
        const recent = Number.isFinite(Number(args.recentRuns)) ? Math.max(0, Math.min(50, Number(args.recentRuns))) : 5;
        return {
          app: state.app,
          credentials: { stored: state.storedTokens, env: state.envTokens },
          projects: state.projects,
          artifacts: state.artifacts.slice(0, 80).map(artifactSummary),
          artifactsTotal: state.artifacts.length,
          runs: state.runs.slice(0, recent).map(runSummary),
          runsTotal: state.runs.length,
          serverTime: state.serverTime,
        };
      },
      { isConcurrencySafe: () => true },
    ),

    build(
      'mcpublish_projects',
      'List, create, update, or delete saved MCPublish projects. A project stores one platform project ID/slug per destination plus default loaders and Minecraft versions. Saving an existing id updates only the supplied fields.',
      {
        action: { type: 'string', enum: ['list', 'save', 'delete'] },
        id: str('Existing project ID; required for delete and for updating on save.'),
        name: str('Project name; required when creating.'),
        description: str('Optional project note.'),
        modrinthId: str('Modrinth project slug or ID.'),
        curseforgeId: str('Numeric CurseForge project ID.'),
        githubRepo: str('GitHub repository as owner/repo.'),
        hangarSlug: str('Hangar project slug.'),
        defaultLoaders: strArray('Default loaders, e.g. ["fabric"].'),
        defaultGameVersions: strArray('Default Minecraft versions, e.g. ["1.21.1"].'),
      },
      ['action'],
      async (args) => {
        if (args.action === 'list') return { projects: store.data.projects };
        if (args.action === 'delete') {
          if (!args.id) throw new Error('id is required for delete.');
          return deleteProject(args.id);
        }
        const payload = pick(args, ['id', 'name', 'description', 'modrinthId', 'curseforgeId', 'githubRepo', 'hangarSlug', 'defaultLoaders', 'defaultGameVersions']);
        const { project, created } = await saveProject(payload);
        return { project, created };
      },
    ),

    build(
      'mcpublish_artifacts',
      'Work with the MCPublish artifact library. list returns compact summaries; inspect returns full hashes and extracted metadata for one artifact; import copies a local build file (JAR/ZIP) into the library, reads its mod metadata without executing it, and deduplicates by SHA-256; delete removes the stored file and index entry (run history keeps its snapshot).',
      {
        action: { type: 'string', enum: ['list', 'inspect', 'import', 'delete'] },
        id: str('Artifact ID; required for inspect and delete.'),
        path: str('Absolute path of a local build file; required for import.'),
        filename: str('Optional stored filename override for import.'),
      },
      ['action'],
      async (args) => {
        if (args.action === 'list') {
          return { total: store.data.artifacts.length, artifacts: store.data.artifacts.map(artifactSummary) };
        }
        if (args.action === 'inspect') {
          const artifact = store.getArtifact(String(args.id || ''));
          if (!artifact) throw new Error('Artifact not found.');
          return { artifact: { ...artifactSummary(artifact), hashes: artifact.hashes, metadata: artifact.metadata } };
        }
        if (args.action === 'delete') {
          if (!args.id) throw new Error('id is required for delete.');
          return deleteArtifact(args.id);
        }
        if (!args.path) throw new Error('path is required for import.');
        const result = await importArtifactFile(args.path, { filename: args.filename });
        return {
          artifact: { ...artifactSummary(result.artifact), metadata: result.artifact.metadata },
          duplicate: result.duplicate,
        };
      },
      { isConcurrencySafe: (args) => args?.action === 'list' || args?.action === 'inspect' },
    ),

    build(
      'mcpublish_publish',
      'Publish a Minecraft release, or validate it with a dry run. Set dryRun=true first to run the full preflight without any network writes; set dryRun=false only when the user has asked for a real publish. Platform tokens are read on the host from the DSH credential store (saved via Settings → MCPublish 发布台 → 凭据与工具 → Save credentials) or MODRINTH_TOKEN / CURSEFORGE_TOKEN / GITHUB_TOKEN / HANGAR_TOKEN; tokens are never accepted from or returned to the model. Per-destination failures are reported in results (a partial or failed run is still a returned run, not a tool error).',
      {
        dryRun: { type: 'boolean', description: 'true validates everything and sends nothing; false performs real external publishes.' },
        artifactIds: strArray('One or more artifact IDs from mcpublish_state / mcpublish_artifacts.', { minItems: 1, maxItems: 20 }),
        primaryArtifactId: str('Primary artifact ID; defaults to the first artifact.'),
        release: {
          type: 'object',
          description: 'Release metadata. Omitted fields fall back to artifact metadata where available.',
          properties: RELEASE_PROPERTIES,
          additionalProperties: false,
        },
        targets: TARGETS_SCHEMA,
      },
      ['dryRun', 'artifactIds', 'targets'],
      async (args) => {
        const body = {
          dryRun: args.dryRun === true,
          artifactIds: args.artifactIds,
          ...(args.primaryArtifactId ? { primaryArtifactId: args.primaryArtifactId } : {}),
          release: pick(args.release, RELEASE_KEYS),
          targets: pickTargets(args.targets),
        };
        const run = await runPublish(body, { publicBaseUrl: getPublicBaseUrl(), services: getServices() });
        const { logs, ...rest } = run;
        return { ...rest, logCount: (logs || []).length, logs: (logs || []).slice(-80) };
      },
      { isConcurrencySafe: () => false, timeoutMs: 900000 },
    ),

    build(
      'mcpublish_runs',
      'Read or delete MCPublish release-run history. list returns newest-first summaries with per-destination status; get returns one full run including redacted logs and result details; delete removes only the stored run record.',
      {
        action: { type: 'string', enum: ['list', 'get', 'delete'] },
        id: str('Run ID; required for get and delete.'),
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Maximum summaries for list (default 20).' },
        status: { type: 'string', enum: ['success', 'partial', 'failed', 'dry-run'], description: 'Optional list filter.' },
      },
      ['action'],
      async (args) => {
        if (args.action === 'list') {
          const { total, runs } = listRuns({ limit: args.limit ?? 20, status: args.status });
          return { total, runs: runs.map(runSummary) };
        }
        if (!args.id) throw new Error(`id is required for ${args.action}.`);
        if (args.action === 'delete') return deleteRun(args.id);
        return { run: getRun(args.id) };
      },
      { isConcurrencySafe: (args) => args?.action !== 'delete' },
    ),

    build(
      'mcpublish_workflow',
      'Generate a GitHub Actions workflow YAML that publishes with the upstream Kir-Antipov/mc-publish@v3.3 action from a release and target selection. Returns the filename and YAML text; it does not write or commit files. Hangar is not supported upstream and is only noted in a comment.',
      {
        project: { type: 'object', description: 'Optional saved project data (projectId is read by the generator only for context).', additionalProperties: true },
        release: { type: 'object', properties: RELEASE_PROPERTIES, additionalProperties: false },
        targets: { ...TARGETS_SCHEMA, description: 'Destinations to include; enabled=true targets are written into the workflow.' },
      },
      ['release', 'targets'],
      async (args) => exportWorkflow({ project: args.project, release: pick(args.release, RELEASE_KEYS), targets: pickTargets(args.targets) }),
      { isConcurrencySafe: () => true },
    ),
  ];
}
