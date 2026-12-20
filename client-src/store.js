export const FORM_KEY = 'mcpublish.form.v1';
export const TOKENS_KEY = 'mcpublish.tokens.v1';
export const PREFS_KEY = 'mcpublish.prefs.v1';
export const TAB_KEY = 'mcpublish.dsh.tab.v1';

export const TARGET_ORDER = ['modrinth', 'curseforge', 'github', 'hangar', 'webhook'];
export const TOKEN_PLATFORMS = ['modrinth', 'curseforge', 'github', 'hangar'];

export const ALL_LOADERS = [
  'fabric',
  'quilt',
  'forge',
  'neoforge',
  'paper',
  'purpur',
  'spigot',
  'bukkit',
  'velocity',
  'waterfall',
  'bungeecord',
];

export const LOADER_LABELS = {
  fabric: 'Fabric',
  quilt: 'Quilt',
  forge: 'Forge',
  neoforge: 'NeoForge',
  paper: 'Paper',
  purpur: 'Purpur',
  spigot: 'Spigot',
  bukkit: 'Bukkit',
  velocity: 'Velocity',
  waterfall: 'Waterfall',
  bungeecord: 'BungeeCord',
};

export const COMMON_VERSIONS = ['1.21.4', '1.21.1', '1.21', '1.20.6', '1.20.1', '1.19.2', '1.18.2', '1.17.1'];

export const PLATFORM_META = {
  modrinth: { tokenEnv: 'MODRINTH_TOKEN', short: 'MR' },
  curseforge: { tokenEnv: 'CURSEFORGE_TOKEN', short: 'CF' },
  github: { tokenEnv: 'GITHUB_TOKEN', short: 'GH' },
  hangar: { tokenEnv: 'HANGAR_TOKEN', short: 'HG' },
  webhook: { tokenEnv: '', short: '{}' },
};

export const TARGET_DOCS = {
  modrinth: 'https://modrinth.com/settings/pats',
  curseforge: 'https://console.curseforge.com/',
  github: 'https://github.com/settings/tokens',
  hangar: 'https://hangar.papermc.io/auth/settings/api-keys',
};

export const DEPENDENCY_TYPES = ['required', 'optional', 'incompatible', 'embedded'];

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function defaultTargets() {
  return {
    modrinth: { enabled: false, projectId: '', token: '' },
    curseforge: { enabled: false, projectId: '', token: '' },
    github: {
      enabled: false,
      repo: '',
      tag: '',
      commitish: '',
      token: '',
      draft: false,
      prerelease: false,
      updateExisting: true,
    },
    hangar: { enabled: false, slug: '', token: '', channel: '' },
    webhook: { enabled: false, url: '', token: '' },
  };
}

export function defaultForm() {
  return {
    projectId: null,
    name: '',
    version: '',
    versionType: 'release',
    gameVersions: [],
    loaders: [],
    changelog: '',
    featured: false,
    dependencies: [],
    artifactIds: [],
    primaryArtifactId: null,
    dryRun: false,
    targets: defaultTargets(),
  };
}

function mergeTargets(saved) {
  const targets = defaultTargets();
  for (const key of Object.keys(targets)) {
    const savedTarget = saved && typeof saved[key] === 'object' ? saved[key] : {};
    targets[key] = { ...targets[key], ...savedTarget, token: '' };
  }
  return targets;
}

export function loadDraft() {
  const saved = loadJson(FORM_KEY, null);
  const base = defaultForm();
  if (!saved || typeof saved !== 'object') return base;
  return {
    ...base,
    ...saved,
    gameVersions: Array.isArray(saved.gameVersions) ? saved.gameVersions : [],
    loaders: Array.isArray(saved.loaders) ? saved.loaders : [],
    dependencies: Array.isArray(saved.dependencies) ? saved.dependencies : [],
    artifactIds: Array.isArray(saved.artifactIds) ? saved.artifactIds : [],
    targets: mergeTargets(saved.targets),
  };
}

export function saveDraft(draft) {
  const copy = structuredClone(draft);
  for (const target of Object.values(copy.targets || {})) delete target.token;
  try {
    localStorage.setItem(FORM_KEY, JSON.stringify(copy));
  } catch {
    // Storage can be unavailable; the app keeps working in memory.
  }
}

export function loadTokens() {
  const tokens = loadJson(TOKENS_KEY, {});
  return tokens && typeof tokens === 'object' ? tokens : {};
}

export function loadPrefs() {
  const prefs = loadJson(PREFS_KEY, {});
  return { rememberTokens: prefs?.rememberTokens !== false };
}

export function saveTokens(tokens, prefs) {
  try {
    if (prefs.rememberTokens) localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
    else localStorage.removeItem(TOKENS_KEY);
  } catch {
    // ignore
  }
}

export function savePrefs(prefs, tokens) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
  saveTokens(tokens, prefs);
}

export function loadTab() {
  return loadJson(TAB_KEY, 'overview');
}

export function saveTab(tab) {
  try {
    localStorage.setItem(TAB_KEY, JSON.stringify(tab));
  } catch {
    // ignore
  }
}

export function clearLocalData() {
  for (const key of [FORM_KEY, TOKENS_KEY, PREFS_KEY, TAB_KEY]) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

/** Drop references to artifacts that no longer exist on the server. */
export function pruneDraft(draft, artifacts) {
  const existing = new Set(artifacts.map((artifact) => artifact.id));
  const artifactIds = draft.artifactIds.filter((id) => existing.has(id));
  let primaryArtifactId = draft.primaryArtifactId;
  if (primaryArtifactId && !existing.has(primaryArtifactId)) primaryArtifactId = artifactIds[0] || null;
  if (!primaryArtifactId && artifactIds.length) primaryArtifactId = artifactIds[0];
  if (artifactIds.length === draft.artifactIds.length && primaryArtifactId === draft.primaryArtifactId) return draft;
  return { ...draft, artifactIds, primaryArtifactId };
}

export function selectedArtifacts(draft, artifacts) {
  const byId = new Map(artifacts.map((artifact) => [artifact.id, artifact]));
  return draft.artifactIds.map((id) => byId.get(id)).filter(Boolean);
}

export function primaryArtifact(draft, artifacts) {
  const selected = selectedArtifacts(draft, artifacts);
  return selected.find((artifact) => artifact.id === draft.primaryArtifactId) || selected[0] || null;
}

export function resetDraftForm() {
  return defaultForm();
}

export function adoptArtifact(draft, artifact) {
  const next = structuredClone(draft);
  if (!next.artifactIds.includes(artifact.id)) next.artifactIds.push(artifact.id);
  if (!next.primaryArtifactId) next.primaryArtifactId = artifact.id;
  const metadata = artifact.metadata || {};
  if (!next.version && metadata.version) next.version = metadata.version;
  if (!next.name && metadata.projectName) next.name = metadata.projectName;
  for (const version of metadata.gameVersions || []) {
    if (!next.gameVersions.includes(version)) next.gameVersions.push(version);
  }
  for (const loader of metadata.loaders || []) {
    if (!next.loaders.includes(loader)) next.loaders.push(loader);
  }
  return next;
}

export function applyProject(draft, project) {
  const next = structuredClone(draft);
  next.projectId = project.id;
  if (project.name) next.name = project.name;
  // Replace, never merge: a destination that the chosen project does not map
  // must be disabled and cleared, otherwise a release for project B could go
  // out to project A's still-enabled destination. Tokens are kept (they are
  // account credentials, not project data); the custom webhook is not mapped
  // by a project and is left as the user configured it.
  next.loaders = [...(project.defaultLoaders || [])];
  next.gameVersions = [...(project.defaultGameVersions || [])];
  const targets = next.targets;
  targets.modrinth = { ...targets.modrinth, projectId: project.modrinthId || '', enabled: Boolean(project.modrinthId) };
  targets.curseforge = { ...targets.curseforge, projectId: project.curseforgeId || '', enabled: Boolean(project.curseforgeId) };
  targets.github = { ...targets.github, repo: project.githubRepo || '', tag: '', enabled: Boolean(project.githubRepo) };
  targets.hangar = { ...targets.hangar, slug: project.hangarSlug || '', enabled: Boolean(project.hangarSlug) };
  return next;
}

/** Whether a platform's credentials are optional (custom webhooks authenticate with an optional bearer token). */
export function tokenOptional(platform) {
  return platform === 'webhook';
}

export function buildPublishPayload(draft, tokens) {
  const targets = {};
  for (const [platform, target] of Object.entries(draft.targets)) {
    targets[platform] = { ...target, token: tokens[platform] || target.token || '' };
  }
  return {
    release: {
      name: draft.name,
      version: draft.version,
      versionType: draft.versionType,
      gameVersions: draft.gameVersions,
      loaders: draft.loaders,
      changelog: draft.changelog,
      featured: draft.featured,
      dependencies: draft.dependencies,
    },
    artifactIds: draft.artifactIds,
    primaryArtifactId: draft.primaryArtifactId,
    targets,
    tokens: { ...tokens },
    dryRun: draft.dryRun,
  };
}

export function workflowPayload(draft, projects) {
  const project = projects.find((item) => item.id === draft.projectId) || {};
  return {
    project,
    release: {
      name: draft.name,
      version: draft.version,
      versionType: draft.versionType,
      gameVersions: draft.gameVersions,
      loaders: draft.loaders,
    },
    targets: draft.targets,
  };
}

export function validateDraft(draft, artifacts, tokens, envTokens, t) {
  const issues = [];
  const selected = selectedArtifacts(draft, artifacts);
  if (!selected.length) issues.push(t('validation.addArtifact'));
  if (!draft.version.trim()) issues.push(t('validation.version'));
  if (!draft.gameVersions.length) issues.push(t('validation.gameVersions'));
  if (!draft.loaders.length) issues.push(t('validation.loaders'));
  const enabled = TARGET_ORDER.filter((platform) => draft.targets[platform].enabled);
  if (!enabled.length) issues.push(t('validation.destination'));
  for (const platform of enabled) {
    const target = draft.targets[platform];
    const label = t(`platform.${platform}.label`);
    if (platform === 'modrinth' && !target.projectId.trim()) issues.push(t('validation.modrinthProject'));
    if (platform === 'curseforge' && !target.projectId.trim()) issues.push(t('validation.curseforgeProject'));
    if (platform === 'github' && !/^[\w.-]+\/[\w.-]+$/.test(target.repo.trim())) {
      issues.push(t('validation.githubRepo'));
    }
    if (platform === 'hangar' && !target.slug.trim()) issues.push(t('validation.hangarSlug'));
    if (platform === 'hangar' && selected.length !== 1) issues.push(t('validation.hangarOneFile'));
    if (platform === 'hangar') {
      const supported = ['paper', 'purpur', 'spigot', 'bukkit', 'velocity', 'waterfall', 'bungeecord'];
      if (!draft.loaders.some((loader) => supported.includes(loader))) issues.push(t('validation.hangarPlatform'));
    }
    if (platform === 'webhook') {
      try {
        const url = new URL(target.url.trim());
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      } catch {
        issues.push(t('validation.webhookUrl'));
      }
    }
    if (
      !draft.dryRun &&
      !tokenOptional(platform) &&
      !target.token &&
      !tokens[platform] &&
      !envTokens[platform]
    ) {
      issues.push(t('validation.missingToken', { platform: label }));
    }
  }
  return issues;
}
