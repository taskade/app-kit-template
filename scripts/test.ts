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
  assert.ok(validated.output.includes('app-example/ (4 files)'), validated.output);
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

fs.rmSync(workDir, { recursive: true, force: true });

console.log('\n' + '='.repeat(50));
if (failures === 0) {
  console.log('All tests passed!');
  process.exit(0);
} else {
  console.error(`${failures} test(s) failed.`);
  process.exit(1);
}
