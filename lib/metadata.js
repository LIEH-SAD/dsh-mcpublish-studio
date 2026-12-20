import path from 'node:path';
import { readZipEntries, readZipText } from './zip.js';
import { cleanFilename } from './util.js';

export const LOADERS = [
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

const LOADER_LABEL = {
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

const IGNORED_DEPENDENCIES = new Set([
  'minecraft',
  'fabricloader',
  'fabric-loader',
  'java',
  'quilt_loader',
  'quiltloader',
  'forge',
  'neoforge',
  'paper',
  'spigot',
  'bukkit',
]);

const LOADER_PATTERN = new RegExp(
  `(?:^|[-_+.])(fabric|quilt|neoforge|forge|paper|purpur|spigot|bukkit|velocity|waterfall|bungeecord)(?=$|[-_+.])`,
  'i',
);

export function loaderLabel(loader) {
  return LOADER_LABEL[loader] || loader;
}

export function isMinecraftVersion(value) {
  const match = /^1\.(\d{1,2})(?:\.(\d{1,2}))?$/.exec(String(value ?? '').trim());
  if (!match) return false;
  const minor = Number(match[1]);
  return minor >= 7 && minor <= 40;
}

export function extractMinecraftVersions(text) {
  const found = new Set();
  const source = String(text ?? '');
  const pattern = /(?<![\d.])1\.(\d{1,2})(?:\.(\d{1,2}))?(?![\d.])/g;
  let match;
  while ((match = pattern.exec(source))) {
    const value = match[2] ? `1.${match[1]}.${match[2]}` : `1.${match[1]}`;
    if (isMinecraftVersion(value)) found.add(value);
  }
  return [...found];
}

function exactVersions(value) {
  if (Array.isArray(value)) return [...new Set(value.flatMap(exactVersions))];
  if (typeof value !== 'string' && typeof value !== 'number') return [];
  const text = String(value).trim();
  if (isMinecraftVersion(text)) return [text];
  const commaList = text.split(',').map((item) => item.trim());
  if (commaList.length > 1 && commaList.every(isMinecraftVersion)) return commaList;
  return [];
}

function cleanText(value, max = 2000) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(/\r\n/g, '\n').trim().slice(0, max);
}

function cleanVersion(value) {
  const text = cleanText(value, 120).replace(/^v(?=\d)/i, '');
  if (!text || text.includes('${') || text.toLowerCase() === 'unspecified') return '';
  return text;
}

function pushUnique(target, values) {
  for (const value of values || []) {
    if (value && !target.includes(value)) target.push(value);
  }
}

function detectLoaders(text) {
  const found = [];
  const source = String(text ?? '');
  const pattern = new RegExp(LOADER_PATTERN.source, 'gi');
  let match;
  while ((match = pattern.exec(source))) {
    const loader = match[1].toLowerCase();
    if (!found.includes(loader)) found.push(loader);
  }
  return found;
}

function normalizeLoaderName(value) {
  const lower = String(value ?? '').toLowerCase();
  if (LOADER_LABEL[lower]) return lower;
  if (lower === 'fabric-loader') return 'fabric';
  if (lower === 'neoforge') return 'neoforge';
  if (lower === 'bungee' || lower === 'bungeecord') return 'bungeecord';
  return lower;
}

function guessFromFilename(filename) {
  const base = path.basename(filename, path.extname(filename));
  const gameVersions = extractMinecraftVersions(base);
  const loaders = detectLoaders(base);

  let name = base;
  for (const version of gameVersions) {
    name = name.split(version).join('-');
  }
  name = name
    .replace(new RegExp(`(?:^|[-_+.])(${LOADERS.join('|')})(?=$|[-_+.])`, 'gi'), '-')
    .replace(/[-_.+]{2,}/g, '-')
    .replace(/^-+|-+$/g, '');

  const tokens = base.split(/[-_+\s]+/).filter(Boolean);
  let version = '';
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    const token = tokens[index];
    if (!/^v?\d+(?:\.\d+){1,3}(?:[-+][A-Za-z0-9.-]+)?$/.test(token)) continue;
    if (isMinecraftVersion(token.replace(/^v/i, ''))) continue;
    version = cleanVersion(token);
    if (version) break;
  }

  const nameParts = name.split('-').filter(Boolean);
  const projectName = nameParts
    .filter((part) => !/^v?\d+(?:\.\d+){1,3}/.test(part))
    .join(' ')
    .trim();

  return {
    projectName: projectName || name || base,
    version,
    loaders,
    gameVersions,
  };
}

function parseYamlScalar(raw) {
  let value = String(raw ?? '').trim();
  if (!value) return '';
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  return value.trim();
}

function parseSimpleYaml(text) {
  const result = {};
  for (const rawLine of String(text ?? '').split(/\r?\n/)) {
    if (!rawLine.trim() || /^\s*#/.test(rawLine) || /^\s/.test(rawLine)) continue;
    const index = rawLine.indexOf(':');
    if (index <= 0) continue;
    const key = rawLine.slice(0, index).trim();
    const value = rawLine.slice(index + 1).trim();
    if (!key || value === '|' || value === '>') continue;
    if (value.startsWith('[') && value.endsWith(']')) {
      result[key] = value
        .slice(1, -1)
        .split(',')
        .map((item) => parseYamlScalar(item))
        .filter(Boolean);
    } else {
      result[key] = parseYamlScalar(value);
    }
  }
  return result;
}

function stripTomlComment(line) {
  let quote = null;
  let escaped = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\' && quote === '"') {
      escaped = true;
      continue;
    }
    if ((char === '"' || char === "'") && (!quote || quote === char)) {
      quote = quote ? null : char;
      continue;
    }
    if (char === '#' && !quote) return line.slice(0, index);
  }
  return line;
}

function splitTomlAssignment(line) {
  let quote = null;
  let escaped = false;
  let depth = 0;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\' && quote === '"') {
      escaped = true;
      continue;
    }
    if ((char === '"' || char === "'") && (!quote || quote === char)) {
      quote = quote ? null : char;
      continue;
    }
    if (!quote) {
      if (char === '[') depth += 1;
      if (char === ']') depth -= 1;
      if (char === '=' && depth === 0) {
        return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
      }
    }
  }
  return null;
}

function parseTomlValue(value) {
  const text = value.trim();
  if (!text) return '';
  if (text.startsWith('"') && text.endsWith('"')) {
    try {
      return JSON.parse(text);
    } catch {
      return text.slice(1, -1);
    }
  }
  if (text.startsWith("'") && text.endsWith("'")) return text.slice(1, -1);
  if (text.startsWith("'''") && text.endsWith("'''")) return text.slice(3, -3).trim();
  if (text.startsWith('"""') && text.endsWith('"""')) return text.slice(3, -3).trim();
  if (text.startsWith('[') && text.endsWith(']')) {
    const items = [];
    let quote = null;
    let escaped = false;
    let start = 1;
    for (let index = 1; index < text.length - 1; index += 1) {
      const char = text[index];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === '\\' && quote === '"') {
        escaped = true;
        continue;
      }
      if ((char === '"' || char === "'") && (!quote || quote === char)) {
        quote = quote ? null : char;
        continue;
      }
      if (char === ',' && !quote) {
        items.push(text.slice(start, index).trim());
        start = index + 1;
      }
    }
    items.push(text.slice(start, -1).trim());
    return items.filter(Boolean).map((item) => parseTomlValue(item));
  }
  if (text === 'true') return true;
  if (text === 'false') return false;
  if (/^-?\d+$/.test(text)) return Number(text);
  return text;
}

export function parseToml(text) {
  const root = {};
  const tables = [];
  let current = { name: '', data: root, array: false };

  for (const rawLine of String(text ?? '').split(/\r?\n/)) {
    const line = stripTomlComment(rawLine).trim();
    if (!line) continue;

    const arrayTable = /^\[\[(.+)\]\]$/.exec(line);
    if (arrayTable) {
      const name = arrayTable[1].trim();
      const data = {};
      const existing = root[name];
      if (Array.isArray(existing)) existing.push(data);
      else root[name] = [data];
      current = { name, data, array: true };
      tables.push(current);
      continue;
    }

    const table = /^\[(.+)\]$/.exec(line);
    if (table) {
      const name = table[1].trim();
      const parts = name.split('.').filter(Boolean);
      let cursor = root;
      for (const part of parts.slice(0, -1)) {
        if (!cursor[part] || typeof cursor[part] !== 'object') cursor[part] = {};
        cursor = cursor[part];
      }
      const last = parts.at(-1) || name;
      if (!cursor[last] || typeof cursor[last] !== 'object') cursor[last] = {};
      current = { name, data: cursor[last], array: false };
      tables.push(current);
      continue;
    }

    const assignment = splitTomlAssignment(line);
    if (!assignment) continue;
    const [key, value] = assignment;
    const cleanKey = key.replace(/^["']|["']$/g, '');
    current.data[cleanKey] = parseTomlValue(value);
  }

  return { root, tables };
}

function parseManifest(text) {
  const result = {};
  const lines = String(text ?? '').split(/\r?\n/);
  let currentKey = '';
  for (const line of lines) {
    if (/^\s/.test(line) && currentKey) {
      result[currentKey] += line.trim();
      continue;
    }
    const index = line.indexOf(':');
    if (index <= 0) continue;
    currentKey = line.slice(0, index).trim();
    result[currentKey] = line.slice(index + 1).trim();
  }
  return result;
}

function providerFromFabric(raw) {
  const data = JSON.parse(raw);
  const depends = data.depends && typeof data.depends === 'object' ? data.depends : {};
  const dependencies = [];
  for (const [id, range] of Object.entries(depends)) {
    if (IGNORED_DEPENDENCIES.has(id.toLowerCase())) continue;
    dependencies.push({
      id,
      versionRange: Array.isArray(range) ? range.join(', ') : String(range ?? ''),
      type: 'required',
    });
  }
  return {
    kind: 'mod',
    source: 'fabric.mod.json',
    modId: cleanText(data.id, 120),
    projectName: cleanText(data.name || data.id, 120),
    version: cleanVersion(data.version),
    description: cleanText(data.description),
    environment: cleanText(data.environment, 20),
    loaders: ['fabric'],
    gameVersions: exactVersions(depends.minecraft),
    dependencies,
  };
}

function providerFromQuilt(raw) {
  const data = JSON.parse(raw);
  const loader = data.quilt_loader || {};
  const metadata = loader.metadata || {};
  const dependencies = [];
  const dependencyList = Array.isArray(loader.depends)
    ? loader.depends
    : Array.isArray(data.depends)
      ? data.depends
      : [];
  for (const dependency of dependencyList) {
    if (!dependency || typeof dependency !== 'object') continue;
    const id = String(dependency.id || '');
    if (!id || IGNORED_DEPENDENCIES.has(id.toLowerCase())) continue;
    dependencies.push({
      id,
      versionRange: Array.isArray(dependency.versions)
        ? dependency.versions.join(', ')
        : String(dependency.version ?? dependency.versions ?? ''),
      type: 'required',
    });
  }
  const minecraftDep = dependencyList.find((item) => item && item.id === 'minecraft');
  return {
    kind: 'mod',
    source: 'quilt.mod.json',
    modId: cleanText(loader.id, 120),
    projectName: cleanText(metadata.name || loader.id, 120),
    version: cleanVersion(loader.version),
    description: cleanText(metadata.description),
    environment: cleanText(data.minecraft?.environment, 20),
    loaders: ['quilt'],
    gameVersions: minecraftDep ? exactVersions(minecraftDep.versions) : [],
    dependencies,
  };
}

function providerFromToml(raw, source) {
  const { root, tables } = parseToml(raw);
  const mods = Array.isArray(root.mods) ? root.mods : [];
  const mod = mods[0] || {};
  const dependencies = [];
  for (const table of tables) {
    if (!table.name.startsWith('dependencies.')) continue;
    const data = table.data || {};
    const id = cleanText(data.modId, 120);
    if (!id || IGNORED_DEPENDENCIES.has(id.toLowerCase())) continue;
    const mandatory = data.mandatory !== false;
    dependencies.push({
      id,
      versionRange: Array.isArray(data.versionRange)
        ? data.versionRange.join(', ')
        : cleanText(data.versionRange, 120),
      type: mandatory ? 'required' : 'optional',
    });
  }
  return {
    kind: 'mod',
    source,
    modId: cleanText(mod.modId, 120),
    projectName: cleanText(mod.displayName || mod.modId, 120),
    version: cleanVersion(mod.version),
    description: cleanText(mod.description),
    environment: '',
    loaders: [source.includes('neoforge') ? 'neoforge' : 'forge'],
    gameVersions: exactVersions(root.mcversion || root.minecraftVersion),
    dependencies,
  };
}

function providerFromMcmodInfo(raw) {
  const data = JSON.parse(raw);
  const item = Array.isArray(data) ? data[0] : data;
  if (!item || typeof item !== 'object') return null;
  return {
    kind: 'mod',
    source: 'mcmod.info',
    modId: cleanText(item.modid || item.modId, 120),
    projectName: cleanText(item.name || item.modid, 120),
    version: cleanVersion(item.version),
    description: cleanText(item.description),
    environment: '',
    loaders: ['forge'],
    gameVersions: exactVersions(item.mcversion || item.acceptedMinecraftVersions),
    dependencies: Array.isArray(item.dependencies)
      ? item.dependencies
          .map((dependency) => {
            const id = typeof dependency === 'string' ? dependency : dependency?.modId;
            return id && !IGNORED_DEPENDENCIES.has(String(id).toLowerCase())
              ? { id: String(id), versionRange: '', type: 'required' }
              : null;
          })
          .filter(Boolean)
      : [],
  };
}

function providerFromPluginYaml(raw, source) {
  const data = parseSimpleYaml(raw);
  const pluginLoader = source === 'velocity-plugin.json' ? null : source.replace('.yml', '');
  const loaders =
    source === 'paper-plugin.yml'
      ? ['paper']
      : source === 'velocity-plugin.json'
        ? ['velocity']
        : source === 'bungee.yml'
          ? ['waterfall']
          : ['bukkit'];
  return {
    kind: 'plugin',
    source,
    modId: cleanText(data.id || data.name, 120),
    projectName: cleanText(data.name || data.id, 120),
    version: cleanVersion(data.version),
    description: cleanText(data.description),
    environment: 'server',
    loaders: pluginLoader ? loaders : loaders,
    gameVersions: exactVersions(data['api-version']),
    dependencies: [],
  };
}

function providerFromVelocity(raw) {
  return providerFromPluginYaml(raw, 'velocity-plugin.json');
}

function providerFromBungee(raw) {
  return providerFromPluginYaml(raw, 'bungee.yml');
}

function loadProviders(buffer, entries) {
  const candidates = [
    ['fabric.mod.json', providerFromFabric],
    ['quilt.mod.json', providerFromQuilt],
    ['META-INF/neoforge.mods.toml', (raw) => providerFromToml(raw, 'META-INF/neoforge.mods.toml')],
    ['META-INF/mods.toml', (raw) => providerFromToml(raw, 'META-INF/mods.toml')],
    ['mcmod.info', providerFromMcmodInfo],
    ['paper-plugin.yml', (raw) => providerFromPluginYaml(raw, 'paper-plugin.yml')],
    ['plugin.yml', (raw) => providerFromPluginYaml(raw, 'plugin.yml')],
    ['velocity-plugin.json', providerFromVelocity],
    ['bungee.yml', providerFromBungee],
  ];

  const providers = [];
  for (const [name, parse] of candidates) {
    const raw = readZipText(buffer, entries, name);
    if (!raw) continue;
    try {
      const parsed = parse(raw);
      if (parsed) providers.push(parsed);
    } catch {
      // A malformed metadata file shouldn't prevent the artifact from being uploaded.
    }
  }
  return providers;
}

function addDirectoriesHint(entries) {
  const names = [...entries.keys()];
  if (names.some((name) => name.startsWith('assets/') || name.includes('/lang/'))) return 'resource-pack';
  if (names.some((name) => name.startsWith('data/'))) return 'data-pack';
  return '';
}

/**
 * Inspect a JAR / ZIP and merge embedded metadata with filename heuristics.
 */
export function inspectArtifact(buffer, originalFilename) {
  const filename = cleanFilename(originalFilename);
  const hints = guessFromFilename(filename);
  const entries = readZipEntries(buffer);

  const result = {
    source: 'filename',
    kind: 'mod',
    modId: '',
    projectName: hints.projectName,
    version: hints.version,
    description: '',
    environment: '',
    loaders: [...hints.loaders],
    gameVersions: [...hints.gameVersions],
    dependencies: [],
    confidence: hints.version ? 'medium' : 'low',
    scanned: Boolean(entries),
    filename,
  };

  if (!entries) {
    result.confidence = hints.version ? 'medium' : 'low';
    return result;
  }

  const providers = loadProviders(buffer, entries);
  if (providers.length > 0) {
    const primary = providers[0];
    result.source = primary.source;
    result.kind = primary.kind || result.kind;
    result.modId = primary.modId || result.modId;
    result.projectName = primary.projectName || result.projectName;
    result.version = primary.version || result.version;
    result.description = primary.description || result.description;
    result.environment = primary.environment || result.environment;
    result.loaders = [];
    for (const provider of providers) pushUnique(result.loaders, provider.loaders);
    pushUnique(result.loaders, hints.loaders);
    result.gameVersions = [];
    for (const provider of providers) pushUnique(result.gameVersions, provider.gameVersions);
    pushUnique(result.gameVersions, hints.gameVersions);
    result.dependencies = primary.dependencies || [];
    result.confidence = primary.version && primary.projectName ? 'high' : 'medium';
  }

  const directoryHint = addDirectoriesHint(entries);
  if (directoryHint && !providers.some((provider) => provider.kind === 'mod')) {
    result.kind = directoryHint;
  }

  if (!result.projectName && result.modId) result.projectName = result.modId;
  result.loaders = [...new Set(result.loaders.map(normalizeLoaderName))].filter((loader) =>
    LOADERS.includes(loader),
  );
  result.gameVersions = [...new Set(result.gameVersions)].filter(isMinecraftVersion);
  return result;
}

export function suggestGameVersions(metadata) {
  return [...new Set(metadata?.gameVersions || [])].slice(0, 24);
}

export function summarizeMetadata(metadata) {
  if (!metadata) return '';
  const parts = [];
  if (metadata.version) parts.push(`v${metadata.version}`);
  if (metadata.loaders?.length) parts.push(metadata.loaders.map(loaderLabel).join(' / '));
  if (metadata.gameVersions?.length) parts.push(metadata.gameVersions.join(', '));
  return parts.join(' · ');
}
