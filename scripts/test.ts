/**
 * Checks that assemble.ts and validate.ts read the kit layout that
 * "Export to GitHub" writes (format 1.1: each app is a directory of source
 * files under apps/<id>/).
 *
 * Usage: npx tsx scripts/test.ts
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const FIXTURE = path.join(ROOT, 'fixtures', 'exported-kit');

function run(script: string, kitDir: string) {
  const result = spawnSync('npx', ['tsx', path.join(ROOT, 'scripts', script), kitDir], {
    cwd: ROOT,
    encoding: 'utf-8',
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function readJson(filePath: string): any {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

let failures = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  OK: ${name}`);
  } catch (err) {
    failures++;
    console.error(`  FAIL: ${name}\n    ${(err as Error).message.split('\n').join('\n    ')}`);
  }
}

// Work on a copy, so that the tests never write into the repository.
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-test-'));
const kitDir = path.join(workDir, 'exported-kit');
fs.cpSync(FIXTURE, kitDir, { recursive: true });

console.log('\nExported layout (format 1.1)');

const assembled = run('assemble.ts', kitDir);
const workspacePath = path.join(kitDir, 'dist', 'workspace.json');

test('assemble exits with 0', () => {
  assert.equal(assembled.status, 0, assembled.output);
});

test('the app directory becomes one app item with its source files', () => {
  const bundle = readJson(workspacePath);
  const app = bundle.items['app-example'];
  assert.ok(app != null, `no item "app-example" in ${Object.keys(bundle.items).join(', ')}`);
  assert.equal(app.type, 'space-bundle-app-item');
  assert.equal(app.appId, 'app-example');
  const src = app.files.src.directory;
  assert.equal(
    src['App.tsx'].file.contents,
    fs.readFileSync(path.join(kitDir, 'apps', 'app-example', 'src', 'App.tsx'), 'utf-8'),
  );
  assert.ok(src['main.tsx'].file.contents.includes('createRoot'));
  assert.ok(app.files['package.json'].file != null);
});

test('.taskade/branding.json becomes the app branding, not a source file', () => {
  const app = readJson(workspacePath).items['app-example'];
  assert.equal(app.branding.pageTitle, 'Example App');
  assert.equal(app.files['.taskade'], undefined);
});

test('item ids are the file names, as in the product import', () => {
  const bundle = readJson(workspacePath);
  assert.deepEqual(Object.keys(bundle.items).sort(), [
    'agent-example',
    'app-example',
    'flow-example',
    'project-example',
  ]);
  assert.equal(bundle.items['project-example'].projectId, 'project-example');
});

test('a project comes before the agent that uses it as knowledge, as in the product import', () => {
  const { items } = readJson(workspacePath);
  const ids = Object.keys(items);
  assert.equal(items['agent-example'].template.addToKnowledgeProjectVariables[0].id, 'project-example');
  assert.ok(ids.indexOf('project-example') < ids.indexOf('agent-example'), ids.join(', '));
});

test('a project file with { root, preferences } keeps both', () => {
  const project = readJson(workspacePath).items['project-example'];
  assert.equal(project.root.type, 'root');
  assert.equal(project.preferences.defaultView, 'list');
});

test('the import payload gets no manifest field other than name and description', () => {
  const bundle = readJson(workspacePath);
  for (const key of Object.keys(bundle)) {
    assert.ok(['version', 'name', 'description', 'items'].includes(key), `unexpected key "${key}"`);
  }
  assert.equal(bundle.version, '1');
});

test('dist/manifest.json keeps the manifest, with its version', () => {
  const manifest = readJson(path.join(kitDir, 'dist', 'manifest.json'));
  assert.equal(manifest.version, '1.1');
  assert.equal(manifest.name, 'Example Kit');
});

test('validate exits with 0', () => {
  const validated = run('validate.ts', kitDir);
  assert.equal(validated.status, 0, validated.output);
  assert.ok(validated.output.includes('app-example/ (3 files, branding)'), validated.output);
});

test('validate fails on a manifest format version that the import does not accept', () => {
  const badDir = path.join(workDir, 'bad-version');
  fs.cpSync(kitDir, badDir, { recursive: true });
  const manifestPath = path.join(badDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify({ ...readJson(manifestPath), version: '2.0' }));
  const validated = run('validate.ts', badDir);
  assert.equal(validated.status, 1, validated.output);
  assert.ok(validated.output.includes('version'), validated.output);
});

test('validate fails on an app directory with no files', () => {
  const emptyDir = path.join(workDir, 'empty-app');
  fs.cpSync(kitDir, emptyDir, { recursive: true });
  fs.mkdirSync(path.join(emptyDir, 'apps', 'app-empty'));
  const validated = run('validate.ts', emptyDir);
  assert.equal(validated.status, 1, validated.output);
  assert.ok(validated.output.includes('app-empty'), validated.output);
});

// A copy of the fixture, changed by `change`, for one test.
let variantCount = 0;
function variant(change: (dir: string, app: string) => void): string {
  const dir = path.join(workDir, `variant-${variantCount++}`);
  fs.cpSync(FIXTURE, dir, { recursive: true });
  change(dir, path.join(dir, 'apps', 'app-example'));
  return dir;
}

for (const [name, tree, place] of [
  ['a node that is not an object', { src: 42 }, 'src'],
  ['a file with no contents, deep in the tree', { src: { directory: { 'App.tsx': { file: {} } } } }, 'src/App.tsx'],
  ['a list as a directory', { src: { directory: [] } }, 'src'],
] as const) {
  test(`validate fails on an app tree with ${name}, and names the place`, () => {
    const dir = variant((kit) => fs.writeFileSync(path.join(kit, 'apps', 'broken.json'), JSON.stringify(tree)));
    const validated = run('validate.ts', dir);
    assert.equal(validated.status, 1, validated.output);
    assert.ok(validated.output.includes(`FAIL: broken.json: ${place}: `), validated.output);
  });
}

test('validate accepts text, base64 and an empty directory in an app tree', () => {
  const tree = {
    'a.txt': { file: { contents: '' } },
    'b.png': { file: { contents: { type: 'base64', base64: 'AA==' } } },
    empty: { directory: {} },
  };
  const dir = variant((kit) => fs.writeFileSync(path.join(kit, 'apps', 'good.json'), JSON.stringify(tree)));
  const validated = run('validate.ts', dir);
  assert.equal(validated.status, 0, validated.output);
});

for (const [name, data, field] of [
  ['a bare root', { type: 'text', children: [] }, 'type'],
  ['a wrapped root', { root: { type: 'root', children: [] }, preferences: {} }, 'root.children'],
] as const) {
  test(`an error in a project file with ${name} names the field`, () => {
    const dir = variant((kit) => fs.writeFileSync(path.join(kit, 'projects', 'project-example.json'), JSON.stringify(data)));
    const validated = run('validate.ts', dir);
    assert.equal(validated.status, 1, validated.output);
    assert.ok(validated.output.includes(`FAIL: project-example.json: ${field}: `), validated.output);
  });
}

for (const [name, data] of [
  ['text', 'Answer in one paragraph.'],
  ['a list', []],
  ['null', null],
]) {
  test(`validate fails on an agent team with ${name} as data`, () => {
    const dir = variant((kit) => {
      fs.mkdirSync(path.join(kit, 'agent-teams'));
      const team = { name: 'Example Team', data, agentIds: ['agent-example'] };
      fs.writeFileSync(path.join(kit, 'agent-teams', 'team-example.json'), JSON.stringify(team));
    });
    const validated = run('validate.ts', dir);
    assert.equal(validated.status, 1, validated.output);
    assert.match(validated.output, /team-example\.json: data: /);
  });
}

console.log('\nApp directory rules');

test('files that are not app source are skipped, with one warning for each path', () => {
  const dir = variant((_, app) => {
    fs.writeFileSync(path.join(app, '.env'), 'SECRET=1\n');
    fs.writeFileSync(path.join(app, '.env.local'), 'SECRET=2\n');
    for (const sub of ['dist', '.git', 'node_modules/pkg']) {
      fs.mkdirSync(path.join(app, sub), { recursive: true });
      fs.writeFileSync(path.join(app, sub, 'index.js'), 'SECRET=3\n');
    }
    fs.writeFileSync(path.join(app, '.DS_Store'), 'x');
  });
  const assembledVariant = run('assemble.ts', dir);
  assert.equal(assembledVariant.status, 0, assembledVariant.output);
  const text = fs.readFileSync(path.join(dir, 'dist', 'workspace.json'), 'utf-8');
  assert.ok(!text.includes('SECRET='), 'a skipped file reached dist/workspace.json');
  for (const name of ['.env', '.env.local', 'dist', '.git', 'node_modules', '.DS_Store']) {
    assert.ok(assembledVariant.output.includes(`skipped apps/app-example/${name} `), `no warning for ${name}`);
  }
});

test('a media/<id>/ directory gives a warning', () => {
  const dir = variant((kit) => {
    fs.mkdirSync(path.join(kit, 'media', 'media-example'), { recursive: true });
    fs.writeFileSync(path.join(kit, 'media', 'media-example', 'metadata.json'), '{}');
  });
  const assembledVariant = run('assemble.ts', dir);
  assert.equal(assembledVariant.status, 0, assembledVariant.output);
  assert.ok(assembledVariant.output.includes('Warning: media/ is skipped'), assembledVariant.output);
});

for (const [name, contents] of [
  ['malformed JSON', '{ "pageTitle": '],
  ['a value that is not an object', '["Example App"]'],
]) {
  test(`branding.json with ${name} fails in validate and in assemble`, () => {
    const dir = variant((_, app) => fs.writeFileSync(path.join(app, '.taskade', 'branding.json'), contents));
    const validated = run('validate.ts', dir);
    assert.equal(validated.status, 1, validated.output);
    assert.ok(validated.output.includes('branding.json'), validated.output);
    const assembledVariant = run('assemble.ts', dir);
    assert.equal(assembledVariant.status, 1, assembledVariant.output);
    assert.ok(assembledVariant.output.includes('branding.json'), assembledVariant.output);
  });
}

test('a symbolic link is skipped with a warning, also for .taskade', () => {
  const target = path.join(workDir, 'link-target');
  fs.mkdirSync(target, { recursive: true });
  fs.writeFileSync(path.join(target, 'branding.json'), '{ "pageTitle": "Linked", "description": "Linked" }');
  const dir = variant((_, app) => {
    fs.rmSync(path.join(app, '.taskade'), { recursive: true });
    fs.symlinkSync(target, path.join(app, '.taskade'));
  });
  const assembledVariant = run('assemble.ts', dir);
  assert.equal(assembledVariant.status, 0, assembledVariant.output);
  assert.ok(assembledVariant.output.includes('skipped apps/app-example/.taskade (symbolic link)'), assembledVariant.output);
  const app = readJson(path.join(dir, 'dist', 'workspace.json')).items['app-example'];
  assert.equal(app.branding, undefined);
});

test('an app directory with only .taskade/branding.json fails in validate and in assemble', () => {
  const dir = variant((_, app) => {
    for (const entry of fs.readdirSync(app)) {
      if (entry !== '.taskade') fs.rmSync(path.join(app, entry), { recursive: true });
    }
  });
  const validated = run('validate.ts', dir);
  assert.equal(validated.status, 1, validated.output);
  assert.ok(validated.output.includes('no source files'), validated.output);
  const assembledVariant = run('assemble.ts', dir);
  assert.equal(assembledVariant.status, 1, assembledVariant.output);
});

test('a malformed apps/<id>.json beside apps/<id>/ is not read: both scripts warn and use the directory', () => {
  const dir = variant((kit) => fs.writeFileSync(path.join(kit, 'apps', 'app-example.json'), '{ "old.txt": '));
  const warning = 'apps/app-example.json and apps/app-example/ both exist. The directory is used';
  const validated = run('validate.ts', dir);
  assert.equal(validated.status, 0, validated.output);
  assert.ok(validated.output.includes(warning), validated.output);
  assert.ok(validated.output.includes('app-example/ (3 files, branding)'), validated.output);
  const assembledVariant = run('assemble.ts', dir);
  assert.equal(assembledVariant.status, 0, assembledVariant.output);
  assert.ok(assembledVariant.output.includes(warning), assembledVariant.output);
  const app = readJson(path.join(dir, 'dist', 'workspace.json')).items['app-example'];
  assert.ok(app.files.src != null);
});

test('files, directories and item ids named __proto__ or constructor stay in the assembled JSON', () => {
  const dir = variant((kit, app) => {
    for (const name of ['__proto__', 'constructor']) {
      fs.writeFileSync(path.join(app, 'src', `${name}`), `file ${name}\n`);
      fs.mkdirSync(path.join(app, 'lib', name), { recursive: true });
      fs.writeFileSync(path.join(app, 'lib', name, 'index.ts'), `dir ${name}\n`);
      fs.copyFileSync(path.join(kit, 'agents', 'agent-example.json'), path.join(kit, 'agents', `${name}.json`));
    }
  });
  const assembledVariant = run('assemble.ts', dir);
  assert.equal(assembledVariant.status, 0, assembledVariant.output);
  const bundle = readJson(path.join(dir, 'dist', 'workspace.json'));
  const files = bundle.items['app-example'].files;
  for (const name of ['__proto__', 'constructor']) {
    assert.ok(Object.hasOwn(files.src.directory, name), `src/${name} is missing`);
    assert.equal(files.src.directory[name].file.contents, `file ${name}\n`);
    assert.ok(Object.hasOwn(files.lib.directory, name), `lib/${name}/ is missing`);
    assert.equal(files.lib.directory[name].directory['index.ts'].file.contents, `dir ${name}\n`);
    assert.ok(Object.hasOwn(bundle.items, name), `item ${name} is missing`);
    assert.equal(bundle.items[name].agentId, name);
  }
  const validated = run('validate.ts', dir);
  assert.equal(validated.status, 0, validated.output);
});

test('file names are sorted by code unit, not by locale', () => {
  const dir = variant((_, app) => {
    fs.writeFileSync(path.join(app, 'src', 'B.ts'), 'export const b = 1;\n');
    fs.writeFileSync(path.join(app, 'src', 'a.ts'), 'export const a = 1;\n');
  });
  const assembledVariant = run('assemble.ts', dir);
  assert.equal(assembledVariant.status, 0, assembledVariant.output);
  const src = readJson(path.join(dir, 'dist', 'workspace.json')).items['app-example'].files.src.directory;
  assert.deepEqual(Object.keys(src), ['App.tsx', 'B.ts', 'a.ts', 'main.tsx']);
});

fs.rmSync(workDir, { recursive: true, force: true });

console.log('\n' + '='.repeat(50));
if (failures === 0) {
  console.log('All tests passed!');
  process.exit(0);
} else {
  console.error(`${failures} test(s) failed.`);
  process.exit(1);
}
