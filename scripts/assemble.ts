/**
 * Assembles individual JSON files from agents/, automations/, projects/, apps/
 * into a single SpaceBundleData workspace.json file.
 *
 * Reads both kit layouts (see docs/APP-KIT-SPEC.md):
 *   - format 1.0: an app is one JSON file, apps/<id>.json (a FileSystemTree)
 *   - format 1.1: an app is a directory of source files, apps/<id>/**
 *     ("Export to GitHub" writes this layout)
 *
 * Also copies manifest.json to dist/manifest.json. The import route accepts
 * only the bundle keys, so manifest fields such as version and
 * minPlatformVersion stay in that file and are not sent.
 *
 * Usage: npx tsx scripts/assemble.ts [kit-directory]
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

const ROOT = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..'));
const OUT = path.join(ROOT, 'dist');

interface SpaceBundleData {
  version: '1';
  name?: string;
  description?: string;
  items: Record<string, unknown>;
}

// Not app source: the product import never sees these, because git does not hold them.
const SKIPPED_APP_ENTRIES = new Set(['node_modules', '.DS_Store']);
const BRANDING_PATH = '.taskade/branding.json';

function readJsonFiles(dir: string): Array<{ name: string; data: unknown }> {
  const fullPath = path.join(ROOT, dir);
  if (!fs.existsSync(fullPath)) return [];
  const results: Array<{ name: string; data: unknown }> = [];
  for (const f of fs.readdirSync(fullPath).filter((f) => f.endsWith('.json'))) {
    const filePath = path.join(fullPath, f);
    try {
      results.push({
        name: path.basename(f, '.json'),
        data: JSON.parse(fs.readFileSync(filePath, 'utf-8')),
      });
    } catch (err) {
      console.error(`Error: Failed to parse ${dir}/${f}: ${(err as Error).message}`);
      process.exit(1);
    }
  }
  return results;
}

// Same rule as the product import: text is valid UTF-8 with no null byte, all else is base64.
function fileContents(buffer: Buffer): string | { type: 'base64'; base64: string } {
  if (!buffer.includes(0)) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      // Not UTF-8: fall through to base64.
    }
  }
  return { type: 'base64', base64: buffer.toString('base64') };
}

function readAppTree(dir: string): Record<string, unknown> {
  const tree: Record<string, unknown> = {};
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (SKIPPED_APP_ENTRIES.has(entry.name)) continue;
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      tree[entry.name] = { directory: readAppTree(entryPath) };
    } else if (entry.isFile()) {
      tree[entry.name] = { file: { contents: fileContents(fs.readFileSync(entryPath)) } };
    }
  }
  return tree;
}

// Apps in both layouts. When apps/<id>.json and apps/<id>/ both exist, the directory wins, as in the product import.
function readApps(): Array<{ name: string; files: unknown; branding?: unknown }> {
  const appsDir = path.join(ROOT, 'apps');
  const apps = new Map<string, { name: string; files: unknown; branding?: unknown }>();
  for (const { name, data } of readJsonFiles('apps')) {
    apps.set(name, { name, files: data });
  }
  if (!fs.existsSync(appsDir)) return [...apps.values()];
  for (const entry of fs.readdirSync(appsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const appDir = path.join(appsDir, entry.name);
    const files = readAppTree(appDir);
    let branding: unknown;
    const brandingPath = path.join(appDir, BRANDING_PATH);
    if (fs.existsSync(brandingPath)) {
      try {
        branding = JSON.parse(fs.readFileSync(brandingPath, 'utf-8'));
      } catch (err) {
        console.error(`Error: Failed to parse apps/${entry.name}/${BRANDING_PATH}: ${(err as Error).message}`);
        process.exit(1);
      }
      // Branding is not app source: it is a separate field of the app item.
      const dotTaskade = (files['.taskade'] as { directory: Record<string, unknown> }).directory;
      delete dotTaskade['branding.json'];
      if (Object.keys(dotTaskade).length === 0) delete files['.taskade'];
    }
    apps.set(entry.name, { name: entry.name, files, ...(branding != null ? { branding } : {}) });
  }
  return [...apps.values()];
}

// A project file is a bare root, or { root, preferences?, pinnedAt? } as the product export writes it.
function projectFields(data: any): Record<string, unknown> {
  if (data?.root == null) return { root: data };
  return {
    root: data.root,
    ...(data.preferences != null ? { preferences: data.preferences } : {}),
    ...(data.pinnedAt != null ? { pinnedAt: data.pinnedAt } : {}),
  };
}

function generateRank(index: number): string {
  return `a${index}`;
}

// Read manifest
const manifestPath = path.join(ROOT, 'manifest.json');
if (!fs.existsSync(manifestPath)) {
  console.error('Error: manifest.json not found');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

// The manifest of this template has formatVersion, and its item ids get a type prefix (agent-<file>).
// A manifest that the product exports has no formatVersion: the file names are the item ids, as in
// the product import, so the references between items stay correct.
const prefixIds = manifest.formatVersion != null;
const itemId = (prefix: string, name: string) => (prefixIds ? `${prefix}-${name}` : name);

for (const dir of ['templates', 'agent-teams']) {
  if (fs.existsSync(path.join(ROOT, dir))) {
    console.warn(`Warning: ${dir}/ is skipped. These scripts do not read it.`);
  }
}

// Assemble items
const items: Record<string, unknown> = {};
let rankIndex = 0;

// Agents
for (const { name, data } of readJsonFiles('agents')) {
  const id = itemId('agent', name);
  items[id] = {
    type: 'space-bundle-agent-item',
    agentId: id,
    rank: generateRank(rankIndex++),
    template: data,
  };
}

// Automations (flows)
for (const { name, data } of readJsonFiles('automations')) {
  const id = itemId('flow', name);
  items[id] = {
    type: 'space-bundle-flow-item',
    flowId: id,
    rank: generateRank(rankIndex++),
    template: data,
  };
}

// Projects
for (const { name, data } of readJsonFiles('projects')) {
  const id = itemId('proj', name);
  items[id] = {
    type: 'space-bundle-project-item',
    projectId: id,
    rank: generateRank(rankIndex++),
    ...projectFields(data),
  };
}

// Apps (Taskade Genesis app file systems)
for (const { name, files, branding } of readApps()) {
  const id = itemId('app', name);
  items[id] = {
    type: 'space-bundle-app-item',
    appId: id,
    rank: generateRank(rankIndex++),
    files,
    ...(branding != null ? { branding } : {}),
  };
}

const bundle: SpaceBundleData = {
  version: '1',
  name: manifest.name,
  description: manifest.description,
  items,
};

// Write output
fs.mkdirSync(OUT, { recursive: true });
const outPath = path.join(OUT, 'workspace.json');
fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2));
fs.copyFileSync(manifestPath, path.join(OUT, 'manifest.json'));

console.log(`Assembled ${Object.keys(items).length} items into ${outPath}`);

const counts = {
  agents: Object.values(items).filter((i: any) => i.type === 'space-bundle-agent-item').length,
  automations: Object.values(items).filter((i: any) => i.type === 'space-bundle-flow-item').length,
  projects: Object.values(items).filter((i: any) => i.type === 'space-bundle-project-item').length,
  apps: Object.values(items).filter((i: any) => i.type === 'space-bundle-app-item').length,
};
console.log(`  Agents: ${counts.agents}, Automations: ${counts.automations}, Projects: ${counts.projects}, Apps: ${counts.apps}`);
console.log(
  `  manifest.json (version ${manifest.version ?? '(none)'}, minPlatformVersion ${manifest.minPlatformVersion ?? '(none)'}) copied to dist/manifest.json`,
);
