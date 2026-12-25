/**
 * Runs `npm run export`, `npm run build` and `npm run import` in a copy of this template, against a
 * mock of the two bundle routes on 127.0.0.1. Then it compares the bundle that is sent with the
 * bundle that was exported. It writes only into a temporary folder, and all ids are made up.
 *
 * Usage: npx tsx scripts/test-round-trip.ts
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

type Items = Record<string, any>;

const text = (id: string, value: string, children: unknown[] = []) => ({
  type: 'text',
  id,
  text: { ops: [{ insert: `${value}\n` }] },
  children,
});
const root = (title: string) => ({ type: 'root', children: [text('root', title, [text('row', 'A row')])] });
const command = { id: 'reply', name: 'Reply', prompt: 'Read the open deals and write a short reply.', mode: 'default' };

// One item of each type, in the order of a real export. The links are the point of this kit: the
// automation asks the agent AGsales and reads the project PRdeals, the agent uses PRdeals as
// knowledge, and the team names both agents.
const EXPORTED: Items = {
  FLfollowup: {
    rank: 'a0',
    dependsOn: ['AGsales', 'PRdeals'],
    type: 'space-bundle-flow-item',
    flowId: 'FLfollowup',
    template: {
      version: '2',
      flowTitle: 'Follow up',
      trigger: { type: 'WEBHOOK', valid: true, settings: {} },
      actions: [
        {
          type: 'PIECE',
          valid: true,
          settings: { pieceName: 'example', actionName: 'ask', input: { agentId: 'AGsales', projectId: 'PRdeals' } },
        },
      ],
      variables: {
        AGsales: { id: 'AGsales', rank: 'a0', type: 'string' },
        PRdeals: { id: 'PRdeals', rank: 'a1', type: 'string' },
      },
    },
  },
  PRdeals: {
    rank: 'a1',
    type: 'space-bundle-project-item',
    projectId: 'PRdeals',
    root: root('Deals'),
    preferences: { defaultView: 'board', avatar: { type: 'emoji', value: '\u{1F4BC}' }, coverImageType: 'banner' },
    pinnedAt: '2026-01-02T03:04:05.000Z',
  },
  PRnotes: { rank: 'a2', type: 'space-bundle-project-item', projectId: 'PRnotes', root: root('Notes') },
  TPdeal: {
    rank: 'a3',
    type: 'space-bundle-template-item',
    projectId: 'TPdeal',
    root: root('New deal'),
    preferences: { defaultView: 'table' },
  },
  AGsales: {
    type: 'space-bundle-agent-item',
    agentId: 'AGsales',
    rank: 'a4',
    template: {
      version: '1',
      name: 'Sales Agent',
      llm: { type: 'example-provider', name: 'example-provider/example-model' },
      commands: [command],
      variables: { PRdeals: { id: 'PRdeals', rank: 'a0', type: 'string' } },
      addToKnowledgeProjectVariables: [{ id: 'PRdeals', type: 'agent-template-variable-input-type' }],
    },
  },
  AGwriter: {
    type: 'space-bundle-agent-item',
    agentId: 'AGwriter',
    rank: 'a5',
    template: { version: '1', name: 'Writer', commands: [command] },
  },
  TMsales: {
    type: 'space-bundle-agent-team-item',
    agentTeamId: 'TMsales',
    rank: 'a6',
    name: 'Sales Team',
    data: { instruction: 'Answer in one paragraph.', members: { AGsales: { role: 'Lead' } } },
    agentIds: ['AGsales', 'AGwriter'],
  },
  MDlogo: { type: 'space-bundle-media-item', mediaId: 'MDlogo', rank: 'a7' },
  default: {
    rank: 'a8',
    type: 'space-bundle-app-item',
    appId: 'default',
    files: { src: { directory: { 'App.tsx': { file: { contents: 'export default () => null;\n' } } } } },
    branding: { pageTitle: 'Deals', description: 'The deals of the team.' },
  },
  XXlater: { type: 'space-bundle-later-item', laterId: 'XXlater', rank: 'a9' },
};

// The JSON import refuses media, and these scripts do not know the type of XXlater.
const { MDlogo: _media, XXlater: _later, ...EXPECTED } = EXPORTED;

let failures = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`  OK: ${name}`);
  } catch (err) {
    failures++;
    console.error(`  FAIL: ${name}\n    ${(err as Error).message.split('\n').slice(0, 30).join('\n    ')}`);
  }
}

// --- The mock API ---

let served: Items = EXPORTED;
let imported: any;

const server = http.createServer((request, response) => {
  const reply = (status: number, body: unknown) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(body));
  };
  if (request.headers.authorization !== 'Bearer tskdp_example') return reply(401, { ok: false });
  if (request.method === 'GET' && request.url === '/api/v1/bundles/source-example/export') {
    return reply(200, { ok: true, item: { version: '1', items: served } });
  }
  if (request.method === 'POST' && request.url === '/api/v1/bundles/target-example/import') {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      imported = JSON.parse(body).bundleData;
      reply(200, { ok: true, item: { id: 'installation-example' } });
    });
    return;
  }
  reply(404, { ok: false });
});
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

// --- A copy of the template, as "Use this template" gives it ---

const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-'));

function copyOfTemplate(name: string): string {
  const dir = path.join(workDir, name);
  fs.mkdirSync(dir);
  for (const entry of ['agents', 'automations', 'projects', 'apps', 'media', 'scripts', 'manifest.json', 'package.json']) {
    fs.cpSync(path.join(ROOT, entry), path.join(dir, entry), { recursive: true });
  }
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'));
  return dir;
}

function npmRun(dir: string, script: string, workspaceId = ''): Promise<{ status: number | null; output: string }> {
  const child = spawn('npm', ['run', script], {
    cwd: dir,
    env: {
      ...process.env,
      TASKADE_API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
      TASKADE_API_TOKEN: 'tskdp_example',
      TASKADE_WORKSPACE_ID: workspaceId,
    },
  });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  return new Promise((resolve) => child.on('close', (status) => resolve({ status, output })));
}

const readJson = (...parts: string[]) => JSON.parse(fs.readFileSync(path.join(...parts), 'utf-8'));
const writeJson = (value: unknown, ...parts: string[]) => fs.writeFileSync(path.join(...parts), JSON.stringify(value));

/** Every file below a folder, as paths relative to it. It does not follow a symbolic link. */
function listFiles(dir: string, below = ''): string[] {
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(below, entry.name);
    if (entry.isDirectory()) return listFiles(path.join(dir, entry.name), file);
    return entry.isFile() ? [file] : [];
  });
  return files.sort();
}

/** Each project that an agent uses as knowledge must stand before the agent. */
function assertProjectsFirst(built: Items) {
  const ids = Object.keys(built);
  let links = 0;
  for (const [id, item] of Object.entries(built)) {
    for (const link of item.template?.addToKnowledgeProjectVariables ?? []) {
      links++;
      assert.ok(ids.includes(link.id) && ids.indexOf(link.id) < ids.indexOf(id), `${link.id} is not before ${id}: ${ids.join(', ')}`);
    }
  }
  assert.ok(links > 0, 'the kit has no agent with a project as knowledge');
}

/** The items of the build, after npm run build. */
const builtItems = (dir: string): Items => readJson(dir, 'dist', 'workspace.json').items;

console.log('\nExport, build and import');

const kit = copyOfTemplate('kit');
const isItemFile = (file: string) => file.endsWith('.json');
const exampleFiles = ['agents', 'automations', 'projects', 'apps'].flatMap((dir) =>
  listFiles(path.join(kit, dir)).filter(isItemFile).map((file) => path.join(dir, file)),
);
fs.writeFileSync(path.join(kit, 'projects', 'README.md'), '# A note, not an item\n');
const exported = await npmRun(kit, 'export', 'source-example');
const exportedFile = path.join(kit, 'dist', 'workspace.json');
const directlyImportable = fs.existsSync(exportedFile) ? readJson(exportedFile).items : undefined;
const built = await npmRun(kit, 'build');
const sent = await npmRun(kit, 'import', 'target-example');
const items: Items = imported?.items ?? {};

await test('the three commands exit with 0', () => {
  assert.equal(exported.status, 0, exported.output);
  assert.equal(built.status, 0, built.output);
  assert.equal(sent.status, 0, sent.output);
});

await test('every item keeps its id, and no item is lost or added', () => {
  assert.deepEqual(Object.keys(items).sort(), Object.keys(EXPECTED).sort());
});

for (const [id, item] of Object.entries(EXPECTED)) {
  await test(`${item.type} ${id} keeps every field`, () => assert.deepEqual(items[id], item));
}

await test('the items keep the order of the export, with a project before the agent that uses it', () => {
  assert.deepEqual(Object.keys(items), Object.keys(EXPECTED));
});

await test('the export warns about each item that it leaves out', () => {
  assert.match(exported.output, /Warning: .*media/i);
  assert.match(exported.output, /Warning: .*space-bundle-later-item/);
});

await test('dist/workspace.json of the export holds only items that the JSON import accepts', () => {
  assert.deepEqual(directlyImportable, EXPECTED);
});

await test('the earlier kit files move to dist/, and none is lost', () => {
  const kept = listFiles(path.join(kit, 'dist')).filter((file) => file.startsWith('replaced-'));
  assert.deepEqual(kept.map((file) => file.split(path.sep).slice(1).join(path.sep)).sort(), exampleFiles.sort());
  const moved = kept.find((file) => file.endsWith('research-agent.json'))!;
  assert.equal(
    fs.readFileSync(path.join(kit, 'dist', moved), 'utf-8'),
    fs.readFileSync(path.join(ROOT, 'agents', 'research-agent.json'), 'utf-8'),
  );
});

await test('a file that is not an item stays in its folder', () => {
  assert.equal(fs.readFileSync(path.join(kit, 'projects', 'README.md'), 'utf-8'), '# A note, not an item\n');
});

console.log('\nChanges after an export');

await test('a new file gets an id with a prefix, and the exported items do not change', async () => {
  const link = { id: 'proj-plan', type: 'agent-template-variable-input-type' };
  const writer = { ...EXPORTED.AGwriter.template, addToKnowledgeProjectVariables: [link] };
  writeJson(writer, kit, 'agents', 'AGwriter.json');
  writeJson(EXPORTED.AGwriter.template, kit, 'agents', 'helper.json');
  writeJson(root('Plan'), kit, 'projects', 'plan.json');
  const result = await npmRun(kit, 'build');
  assert.equal(result.status, 0, result.output);
  const { 'agent-helper': helper, 'proj-plan': plan, ...others } = builtItems(kit);
  assert.equal(helper.agentId, 'agent-helper');
  assert.equal(plan.projectId, 'proj-plan');
  assert.deepEqual(others, { ...EXPECTED, AGwriter: { ...EXPORTED.AGwriter, template: writer } });
  assertProjectsFirst(builtItems(kit));
});

await test('a renamed file gives a warning, because the links to its id break', async () => {
  fs.renameSync(path.join(kit, 'agents', 'AGwriter.json'), path.join(kit, 'agents', 'writer.json'));
  const result = await npmRun(kit, 'build');
  assert.match(result.output, /Warning: agents\/AGwriter\.json /);
});

await test('a second export replaces the kit, and moves only the files that it changes', async () => {
  const { PRnotes: _removed, ...rest } = EXPORTED;
  served = { ...rest, AGwriter: { ...EXPORTED.AGwriter, template: { ...EXPORTED.AGwriter.template, name: 'Editor' } } };
  const before = new Set(fs.readdirSync(path.join(kit, 'dist')));
  const result = await npmRun(kit, 'export', 'source-example');
  assert.equal(result.status, 0, result.output);
  const [added, ...more] = fs.readdirSync(path.join(kit, 'dist')).filter((name) => !before.has(name));
  assert.deepEqual(more, []);
  assert.deepEqual(listFiles(path.join(kit, 'dist', added)), [
    path.join('agents', 'helper.json'),
    path.join('agents', 'writer.json'),
    path.join('projects', 'PRnotes.json'),
    path.join('projects', 'plan.json'),
  ]);
  const rebuilt = await npmRun(kit, 'build');
  assert.equal(rebuilt.status, 0, rebuilt.output);
  const { PRnotes: _notes, ...expected } = EXPECTED;
  assert.deepEqual(builtItems(kit), { ...expected, AGwriter: served.AGwriter });
});

await test('a project moves before an agent that stands first in the export', async () => {
  const dir = copyOfTemplate('agent-first');
  served = Object.fromEntries(Object.entries(EXPORTED).reverse());
  assert.ok(Object.keys(served).indexOf('AGsales') < Object.keys(served).indexOf('PRdeals'));
  const result = await npmRun(dir, 'export', 'source-example');
  assert.equal(result.status, 0, result.output);
  const rebuilt = await npmRun(dir, 'build');
  assert.equal(rebuilt.status, 0, rebuilt.output);
  assert.deepEqual(builtItems(dir), EXPECTED);
  assertProjectsFirst(builtItems(dir));
});

await test('an export moves an app directory, because a directory wins over the new JSON file', async () => {
  const dir = copyOfTemplate('app-directory');
  for (const app of ['default', 'old-app']) {
    fs.mkdirSync(path.join(dir, 'apps', app, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'apps', app, 'src', 'App.tsx'), 'export default () => "old";\n');
  }
  served = EXPORTED;
  const result = await npmRun(dir, 'export', 'source-example');
  assert.equal(result.status, 0, result.output);
  assert.deepEqual(listFiles(path.join(dir, 'apps')).filter((file) => !file.endsWith('.md')), ['default.json']);
  const moved = listFiles(path.join(dir, 'dist')).filter((file) => file.endsWith(path.join('src', 'App.tsx')));
  assert.equal(moved.length, 2, moved.join(', '));
  const rebuilt = await npmRun(dir, 'build');
  assert.equal(rebuilt.status, 0, rebuilt.output);
  assert.deepEqual(builtItems(dir), EXPECTED);
});

await test('an export with an item id that is not a file name changes nothing', async () => {
  const dir = copyOfTemplate('unsafe');
  const before = listFiles(dir);
  served = { ...EXPORTED, '../outside': { ...EXPORTED.AGwriter, agentId: '../outside' } };
  const result = await npmRun(dir, 'export', 'source-example');
  assert.equal(result.status, 1, result.output);
  assert.deepEqual(listFiles(dir), before);
});

console.log('\nA kit with no export');

await test('a project comes before an agent that uses it as knowledge', async () => {
  const dir = copyOfTemplate('by-hand');
  const agentFile = path.join(dir, 'agents', 'research-agent.json');
  const link = 'proj-roadmap';
  writeJson(
    {
      ...readJson(agentFile),
      variables: { [link]: { id: link, rank: 'a0', type: 'string' } },
      addToKnowledgeProjectVariables: [{ id: link, type: 'agent-template-variable-input-type' }],
    },
    agentFile,
  );
  const result = await npmRun(dir, 'build');
  assert.equal(result.status, 0, result.output);
  assertProjectsFirst(builtItems(dir));
});

await test('two files with the same item id fail in assemble', async () => {
  const dir = copyOfTemplate('same-id');
  const { formatVersion: _format, ...manifest } = readJson(dir, 'manifest.json');
  writeJson({ ...manifest, version: '1.1' }, dir, 'manifest.json');
  fs.copyFileSync(path.join(dir, 'projects', 'roadmap.json'), path.join(dir, 'projects', 'research-agent.json'));
  const result = await npmRun(dir, 'assemble');
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /research-agent/);
});

server.close();
fs.rmSync(workDir, { recursive: true, force: true });

console.log('\n' + '='.repeat(50));
if (failures === 0) {
  console.log('All round-trip tests passed!');
  process.exit(0);
} else {
  console.error(`${failures} round-trip test(s) failed.`);
  process.exit(1);
}
