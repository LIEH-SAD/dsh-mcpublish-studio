import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const toolsRequire = createRequire(path.resolve(root, '..', '.tools', 'tools.cjs'));
const esbuild = toolsRequire('esbuild');

test('built client bundle registers both settings slots through the module loader', () => {
  const code = fs.readFileSync(path.join(root, 'lib', 'client.js'), 'utf8');
  let registration = null;
  const sandbox = { window: { __ModuleLoader__: { load(entry) { registration = entry; } } }, console };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  assert.equal(registration?.id, 'dsh-mcpublish-studio');
  assert.equal(typeof registration.factory, 'function');

  const ReactStub = { createElement: () => null, Fragment: 'Fragment', useState: () => [0, () => {}], useEffect: () => {} };
  const mod = registration.factory((id) => {
    assert.equal(id, 'react');
    return ReactStub;
  });
  assert.deepEqual([...mod.inject].sort(), ['locale', 'slots']);
  const slots = [];
  const locale = { getLocale: () => ({ active: 'zh-CN' }), subscribe: () => () => {} };
  mod.apply({
    get: (name) => (name === 'locale' ? locale : undefined),
    locale,
    slots: {
      inject(name, callback) {
        callback();
      },
      register(options, component) {
        slots.push({ ...options, label: typeof options.label === 'function' ? options.label() : options.label, component });
        return () => {};
      },
    },
  });
  const section = slots.find((item) => item.name === 'settings.section');
  const icon = slots.find((item) => item.name === 'settings.section.icon');
  assert.equal(section.id, 'mcpublish-studio');
  assert.equal(section.order, 36);
  assert.equal(section.label, 'MCPublish 发布台');
  assert.equal(typeof section.component, 'function');
  assert.equal(icon.id, 'mcpublish-studio');
  assert.equal(typeof icon.component, 'function');
  assert.doesNotThrow(() => icon.component({ size: 16 }));
});

test('all views render in Chinese and English without throwing or leaking copy keys', async () => {
  // The harness imports React / react-dom from the workspace build-tools
  // directory, so it is written below .tools/ and removed afterwards.
  const cacheDir = path.resolve(root, '..', '.tools', '.cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  const outFile = path.join(cacheDir, `render-harness-${process.pid}-${Date.now()}.mjs`);
  try {
    await esbuild.build({
      entryPoints: [path.join(here, 'render-harness.jsx')],
      outfile: outFile,
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: ['node20'],
      jsx: 'transform',
      jsxFactory: 'React.createElement',
      jsxFragment: 'React.Fragment',
      external: ['react', 'react-dom/server'],
      nodePaths: [path.resolve(root, '..', '.tools', 'node_modules')],
      logLevel: 'silent',
    });
    const { render } = await import(pathToFileURL(outFile).href);
    for (const locale of ['zh-CN', 'en-US']) {
      const out = render(locale);
      for (const [name, html] of Object.entries(out)) {
        assert.ok(html.length > 50, `${locale}/${name} should render content`);
        const leaked = html.match(/(?:common|release|dashboard|projects|artifacts|runs|settings|nav|token|validation|dsh|time)\.[a-zA-Z][a-zA-Z0-9.]*/g);
        assert.equal(leaked, null, `${locale}/${name} leaked untranslated keys: ${leaked?.slice(0, 5).join(', ')}`);
      }
      assert.match(out.overview, /Cool Mod/);
      assert.match(out.release, /coolmod-1\.2\.3\.jar/);
      assert.match(out.release, /v1\.2\.3/);
      assert.match(out.release, /Preflight check failed\./);
      assert.match(out.release, /another\.jar/);
      assert.match(out.projects, /cool-mod/);
      assert.match(out.artifacts, /coolmod-1\.2\.3\.jar/);
      assert.match(out.runs, /run_dry/);
      assert.match(out.settings, /MODRINTH_TOKEN/);
      assert.match(out.runDetail, /Rate limited\./);
      assert.match(out.runResult, /Modrinth/);
      // Tab bar labels survive in both languages.
      assert.match(out.app, /role="tab"/);
    }
  } finally {
    await fsp.rm(outFile, { force: true });
  }
});
