/**
 * Selects the apps of a kit and reads one app in the format 1.1 layout (apps/<id>/** as a
 * directory of source files). assemble.ts and validate.ts both use it, so they apply the same
 * rules to the same kit.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

const BRANDING_PATH = '.taskade/branding.json';

// The product import reads the files that git holds. These are not app source and are often
// ignored by git, so the scripts skip them: .git, node_modules, dist, .DS_Store, .env and .env.*
const SKIPPED_NAMES = new Set(['.git', 'node_modules', 'dist', '.DS_Store', '.env']);

function isSkippedName(name: string): boolean {
  return SKIPPED_NAMES.has(name) || name.startsWith('.env.');
}

export interface AppDirectory {
  /** The FileSystemTree of the app, without .taskade/branding.json. */
  files: Record<string, unknown>;
  /** The number of source files in `files`. */
  fileCount: number;
  /** The parsed .taskade/branding.json, if the app has one. */
  branding?: Record<string, unknown>;
  /** Paths (relative to the kit) that the scripts skip, each with the reason. */
  skipped: string[];
  /** Problems that make the app invalid. */
  errors: string[];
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

// Plain code-unit order, so the output does not depend on the locale.
function byName(a: fs.Dirent, b: fs.Dirent): number {
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

export function readAppDirectory(appDir: string, label: string): AppDirectory {
  const result: AppDirectory = { files: {}, fileCount: 0, skipped: [], errors: [] };

  function walk(dir: string, relative: string): Record<string, unknown> {
    // No prototype: a file or directory named __proto__ must stay a normal key.
    const tree: Record<string, unknown> = Object.create(null);
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort(byName)) {
      const relativePath = relative === '' ? entry.name : `${relative}/${entry.name}`;
      const entryPath = path.join(dir, entry.name);
      if (isSkippedName(entry.name)) {
        result.skipped.push(`${label}/${relativePath} (not app source)`);
      } else if (entry.isSymbolicLink()) {
        result.skipped.push(`${label}/${relativePath} (symbolic link)`);
      } else if (entry.isDirectory()) {
        const subtree = walk(entryPath, relativePath);
        if (Object.keys(subtree).length > 0) tree[entry.name] = { directory: subtree };
      } else if (entry.isFile() && relativePath === BRANDING_PATH) {
        // Branding is not app source: it is a separate field of the app item.
        result.branding = readBranding(entryPath, `${label}/${relativePath}`);
      } else if (entry.isFile()) {
        tree[entry.name] = { file: { contents: fileContents(fs.readFileSync(entryPath)) } };
        result.fileCount++;
      }
    }
    return tree;
  }

  function readBranding(filePath: string, name: string): Record<string, unknown> | undefined {
    let data: unknown;
    try {
      data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (err) {
      result.errors.push(`${name}: invalid JSON (${(err as Error).message})`);
      return undefined;
    }
    if (data == null || typeof data !== 'object' || Array.isArray(data)) {
      result.errors.push(`${name}: must be a JSON object`);
      return undefined;
    }
    return data as Record<string, unknown>;
  }

  result.files = walk(appDir, '');
  if (result.fileCount === 0) {
    result.errors.push(`${label}/: app directory has no source files`);
  }
  return result;
}

export type AppSource = { name: string; layout: 'json' | 'directory'; path: string };

/**
 * The apps of a kit, in the order of apps/. A directory apps/<id>/ wins over apps/<id>.json, as
 * in the product import: the scripts skip that JSON file before they parse it, with a warning.
 */
export function selectAppSources(appsDir: string): { sources: AppSource[]; warnings: string[] } {
  const result: { sources: AppSource[]; warnings: string[] } = { sources: [], warnings: [] };
  if (!fs.existsSync(appsDir)) return result;
  const entries = fs.readdirSync(appsDir, { withFileTypes: true });
  const directories = new Set(entries.filter((e) => e.isDirectory()).map((e) => e.name));
  for (const entry of entries) {
    const entryPath = path.join(appsDir, entry.name);
    if (entry.isDirectory()) {
      result.sources.push({ name: entry.name, layout: 'directory', path: entryPath });
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      const name = path.basename(entry.name, '.json');
      if (directories.has(name)) {
        result.warnings.push(`apps/${name}.json and apps/${name}/ both exist. The directory is used, and the JSON file is not read.`);
      } else {
        result.sources.push({ name, layout: 'json', path: entryPath });
      }
    }
  }
  return result;
}
