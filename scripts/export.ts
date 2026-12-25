/**
 * Exports a Taskade workspace into the kit folders: one file for each agent, automation, project,
 * project template, app and agent team.
 *
 * After the export, the kit folders hold only the items of the workspace. The files that were there
 * (the example kit, or an earlier export) move to dist/replaced-<time>/.
 *
 * The file name is the item id, because other items use this id for their links. The fields that a
 * file has no place for go into manifest.json, as exportedItems. See docs/APP-KIT-SPEC.md.
 *
 * Prerequisites:
 *   1. Set TASKADE_API_TOKEN (Personal Access Token: tskdp_...)
 *   2. Set TASKADE_WORKSPACE_ID (source workspace ID)
 *
 * Usage: TASKADE_API_TOKEN=tskdp_... TASKADE_WORKSPACE_ID=... npx tsx scripts/export.ts
 *
 * API endpoint: GET /api/v1/bundles/:workspaceId/export
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import { ITEM_KINDS, splitItem, type Fields } from './kit-items';

const ROOT = path.resolve(import.meta.dirname, '..');
const API_BASE = process.env.TASKADE_API_URL ?? 'https://www.taskade.com';
const API_TOKEN = process.env.TASKADE_API_TOKEN;
const WORKSPACE_ID = process.env.TASKADE_WORKSPACE_ID;

if (!API_TOKEN) {
  console.error('Error: TASKADE_API_TOKEN environment variable is required.');
  console.error('Create a Personal Access Token at https://taskade.com/settings/api');
  process.exit(1);
}

if (!WORKSPACE_ID) {
  console.error('Error: TASKADE_WORKSPACE_ID environment variable is required.');
  console.error('Find your workspace ID in the workspace URL: https://www.taskade.com/spaces/<workspace-id>');
  process.exit(1);
}

const manifestPath = path.join(ROOT, 'manifest.json');
if (!fs.existsSync(manifestPath)) {
  console.error('Error: manifest.json not found');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

console.log(`Exporting workspace ${WORKSPACE_ID}...`);

const url = `${API_BASE}/api/v1/bundles/${WORKSPACE_ID}/export`;

const response = await fetch(url, {
  headers: {
    Authorization: `Bearer ${API_TOKEN}`,
  },
});

if (!response.ok) {
  const body = await response.text();
  console.error(`Export failed (${response.status}): ${body}`);
  process.exit(1);
}

const result = (await response.json()) as { ok: boolean; item: { version: string; items: Record<string, any>; name?: string; description?: string } };
const bundleData = result.item;

// Sort out the items before the first write, so that a bad export changes nothing.
const items: Record<string, Fields> = Object.create(null);
const exportedItems: Record<string, Fields> = Object.create(null);
const files = new Map<string, string>();
const counts = new Map<string, number>();
const skipped = new Map<string, number>();

for (const [id, item] of Object.entries(bundleData.items)) {
  const kind = ITEM_KINDS.find((kind) => kind.type === item.type);
  if (kind == null) {
    skipped.set(item.type, (skipped.get(item.type) ?? 0) + 1);
    continue;
  }
  if (/[\\/:*?"<>|\u0000-\u001f]/.test(id)) {
    console.error(`Error: the item id ${JSON.stringify(id)} is not a file name. The kit did not change.`);
    process.exit(1);
  }
  const { file, rest } = splitItem(kind, item);
  files.set(`${kind.dir}/${id}.json`, JSON.stringify(file, null, 2));
  counts.set(kind.dir, (counts.get(kind.dir) ?? 0) + 1);
  items[id] = item;
  exportedItems[id] = rest;
}

// The bundle, with only the items that npm run import can send
const OUT = path.join(ROOT, 'dist');
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'workspace.json'), JSON.stringify({ ...bundleData, items }, null, 2));
console.log(`Saved dist/workspace.json`);

// An import sends each item file in the kit folders. Move the files that this export does not hold,
// or holds with other content. A file such as projects/README.md is not an item, so it stays.
const time = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
let replacedDir: string | undefined;
let replaced = 0;
for (const { dir } of ITEM_KINDS) {
  const folder = path.join(ROOT, dir);
  if (!fs.existsSync(folder)) continue;
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    // An item is a JSON file. In apps/, a directory is an item too.
    const isItem = entry.isDirectory() ? dir === 'apps' : entry.name.endsWith('.json');
    if (!isItem) continue;
    const source = path.join(folder, entry.name);
    if (entry.isFile() && files.get(`${dir}/${entry.name}`) === fs.readFileSync(source, 'utf-8')) continue;
    replacedDir ??= fs.mkdtempSync(path.join(OUT, `replaced-${time}-`));
    fs.mkdirSync(path.join(replacedDir, dir), { recursive: true });
    fs.renameSync(source, path.join(replacedDir, dir, entry.name));
    replaced++;
  }
}
if (replacedDir != null) {
  console.log(`Moved ${replaced} earlier kit files to ${path.relative(ROOT, replacedDir)}/`);
}

// The manifest first: if a later write fails, assemble warns about each file that is missing.
if (bundleData.name != null) manifest.name = bundleData.name;
if (bundleData.description != null) manifest.description = bundleData.description;
manifest.exportedItems = exportedItems;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

for (const [file, content] of files) {
  const target = path.join(ROOT, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

console.log(`\nExported ${files.size} items from workspace "${bundleData.name ?? WORKSPACE_ID}":`);
for (const [dir, count] of counts) {
  console.log(`  ${dir}/: ${count} files`);
}

for (const [type, count] of skipped) {
  const reason =
    type === 'space-bundle-media-item'
      ? 'The JSON import does not accept media. For media, use the .tsk or ZIP export: https://www.taskade.com/docs/guides/bundles'
      : 'These scripts do not know this type.';
  console.warn(`Warning: skipped ${count} item(s) of the type ${type}. ${reason}`);
}

if (bundleData.name != null) {
  console.log(`\nUpdated manifest.json with workspace name: "${bundleData.name}"`);
} else {
  console.log(`\nUpdated manifest.json. The export holds no name, so the kit keeps the name "${manifest.name}". To change it, edit manifest.json.`);
}
