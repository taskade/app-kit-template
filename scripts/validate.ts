/**
 * Validates the assembled workspace.json against the SpaceBundleData schema.
 * Also validates individual JSON files for structural correctness.
 *
 * Reads both kit layouts: apps/<id>.json (format 1.0) and apps/<id>/** (format 1.1).
 * See docs/APP-KIT-SPEC.md.
 *
 * Usage: npx tsx scripts/validate.ts [kit-directory]
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { z } from 'zod';

import { readAppDirectory, selectAppSources } from './app-directory';

const ROOT = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..'));

// Manifest format versions that the product import accepts.
const SUPPORTED_FORMAT_VERSIONS = ['1.0', '1.1'];

// --- Inline schemas matching Taskade's SpaceBundleData ---
// They follow the public format: https://www.taskade.com/docs/guides/bundles#the-spacebundledata-schema

const DeltaSnapshotZchema = z.object({
  ops: z.array(
    z.union([
      z.object({ insert: z.union([z.string(), z.record(z.string(), z.unknown())]), attributes: z.record(z.string(), z.unknown()).optional() }),
      z.object({ retain: z.number(), attributes: z.record(z.string(), z.unknown()).optional() }),
      z.object({ delete: z.number() }),
    ]),
  ),
});

const FormatZchema = z
  .object({
    node: z.string().nullable().optional(),
    children: z.string().nullable().optional(),
  })
  .nullable()
  .optional();

const BaseNodeZchema = z.object({
  type: z.literal('text'),
  id: z.string().optional(),
  text: DeltaSnapshotZchema,
  format: FormatZchema,
  collapsed: z.boolean().optional(),
  completed: z.boolean().optional(),
  attributes: z.record(z.string(), z.unknown()).optional(),
});

type Node = z.infer<typeof BaseNodeZchema> & { children: Node[] };
const NodeZchema: z.ZodType<Node> = BaseNodeZchema.extend({
  children: z.lazy(() => NodeZchema.array()),
});

const RootZchema = z.object({
  type: z.literal('root'),
  children: NodeZchema.array().min(1).max(1),
  project: z.object({ id: z.string(), revision: z.number() }).optional(),
  fields: z.record(z.string(), z.any()).optional(),
  views: z.record(z.string(), z.any()).optional(),
});

const AgentCommandZchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  prompt: z.string().min(1),
  mode: z.enum(['default', 'plan-and-execute-v1', 'plan-and-execute-v2']).default('default'),
  isBackgroundJob: z.boolean().default(false),
  searchToolEnabled: z.boolean().optional(),
});

const AgentTemplateZchema = z.object({
  version: z.literal('1'),
  name: z.string().optional(),
  description: z.string().optional(),
  persona: z.string().optional(),
  tone: z.string().optional(),
  language: z.string().optional(),
  llm: z
    .object({
      // Any provider: an exported agent can name one that this script does not know.
      type: z.string().min(1),
      name: z.string(),
    })
    .optional(),
  introduction: z.string().optional(),
  avatar: z
    .object({
      type: z.literal('emoji'),
      data: z.object({ value: z.string() }),
    })
    .optional(),
  commands: z.array(AgentCommandZchema),
  conversationStarters: z
    .array(
      z.object({
        id: z.string().min(1),
        text: z.string().min(1),
        prompt: z.string().optional(),
      }),
    )
    .optional(),
  toolbox: z.array(z.any()).optional(),
  variables: z.record(z.string(), z.any()).optional(),
  publicPreferences: z
    .object({
      mode: z.enum(['template', 'chatbot']).optional(),
      canCopyKnowledge: z.boolean().optional(),
      theme: z.enum(['light', 'dark', 'auto']).optional(),
      autoEndChats: z.boolean().optional(),
    })
    .optional(),
  addToKnowledgeProjectVariables: z.array(z.any()).optional(),
});

const FlowTemplateV2Zchema = z.object({
  version: z.literal('2'),
  flowTitle: z.string().optional(),
  trigger: z.object({
    type: z.string(),
    displayName: z.string().optional(),
    valid: z.boolean().optional(),
    settings: z.any().optional(),
    name: z.string().optional(),
  }),
  actions: z.array(
    z.object({
      type: z.string(),
      displayName: z.string().optional(),
      valid: z.boolean().optional(),
      name: z.string().optional(),
      settings: z.any().optional(),
    }),
  ),
  outputs: z.any().optional(),
  variables: z.record(z.string(), z.any()).optional(),
});

const SpaceBundleDataItemBaseZchema = z.object({
  rank: z.string(),
  dependsOn: z.array(z.string()).optional(),
});

const SpaceBundleDataAgentItemZchema = SpaceBundleDataItemBaseZchema.extend({
  type: z.literal('space-bundle-agent-item'),
  agentId: z.string(),
  template: AgentTemplateZchema,
});

const SpaceBundleDataFlowItemZchema = SpaceBundleDataItemBaseZchema.extend({
  type: z.literal('space-bundle-flow-item'),
  flowId: z.string(),
  template: FlowTemplateV2Zchema,
});

const ProjectPreferencesZchema = z
  .object({
    defaultView: z.string().optional(),
    avatar: z.object({ type: z.literal('emoji'), value: z.string() }).optional(),
  })
  .optional();

// A project file is a bare root, or { root, preferences?, pinnedAt? } as the product export writes it.
// The shape picks the schema, so an error names the field. A union says only "Invalid input".
const WrappedRootZchema = z.object({ root: RootZchema, preferences: ProjectPreferencesZchema, pinnedAt: z.string().optional() });
const projectFileSchema = (data: any) => (data?.root != null ? WrappedRootZchema : RootZchema);

const SpaceBundleDataProjectItemZchema = SpaceBundleDataItemBaseZchema.extend({
  type: z.literal('space-bundle-project-item'),
  projectId: z.string(),
  root: RootZchema,
  preferences: ProjectPreferencesZchema,
  pinnedAt: z.string().optional(),
});

const SpaceBundleDataTemplateItemZchema = SpaceBundleDataItemBaseZchema.extend({
  type: z.literal('space-bundle-template-item'),
  projectId: z.string(),
  root: RootZchema,
  preferences: ProjectPreferencesZchema,
  pinnedAt: z.string().optional(),
});

const AgentTeamFileZchema = z.object({
  name: z.string(),
  data: z.record(z.string(), z.unknown()).optional(),
  agentIds: z.array(z.string()),
});

const SpaceBundleDataAgentTeamItemZchema = SpaceBundleDataItemBaseZchema.extend({
  type: z.literal('space-bundle-agent-team-item'),
  agentTeamId: z.string(),
  ...AgentTeamFileZchema.shape,
});

const SpaceBundleDataMediaItemZchema = SpaceBundleDataItemBaseZchema.extend({
  type: z.literal('space-bundle-media-item'),
  mediaId: z.string(),
});

const SpaceBundleDataAppItemZchema = SpaceBundleDataItemBaseZchema.extend({
  type: z.literal('space-bundle-app-item'),
  appId: z.string(),
  files: z.record(z.string(), z.any()),
  branding: z.record(z.string(), z.unknown()).optional(),
});

const SpaceBundleDataItemZchema = z.discriminatedUnion('type', [
  SpaceBundleDataAgentItemZchema,
  SpaceBundleDataFlowItemZchema,
  SpaceBundleDataProjectItemZchema,
  SpaceBundleDataTemplateItemZchema,
  SpaceBundleDataAgentTeamItemZchema,
  SpaceBundleDataMediaItemZchema,
  SpaceBundleDataAppItemZchema,
]);

const SpaceBundleDataZchema = z.object({
  version: z.literal('1'),
  items: z.record(z.string(), SpaceBundleDataItemZchema),
  name: z.string().optional(),
  description: z.string().optional(),
  metaData: z
    .object({
      agentIcons: z.array(z.string()).optional(),
      projectIcons: z.array(z.string()).optional(),
      automationLogoUrls: z.array(z.string()).optional(),
    })
    .optional(),
});

// The items that npm run export lists in manifest.json, each with the fields that its file does not hold.
const ExportedItemsZchema = z.record(z.string(), z.object({ type: z.string(), rank: z.string() }).passthrough());

// --- Validation Logic ---

let errors = 0;

function fail(msg: string) {
  console.error(`  FAIL: ${msg}`);
  errors++;
}

function pass(msg: string) {
  console.log(`  OK: ${msg}`);
}

// 1. Validate manifest.json
console.log('\nValidating manifest.json...');
const manifestPath = path.join(ROOT, 'manifest.json');
if (!fs.existsSync(manifestPath)) {
  fail('manifest.json not found');
} else {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  if (manifest.formatVersion != null) {
    // The manifest of this template: formatVersion is the format, version is the kit version.
    pass('formatVersion present');
    if (!manifest.name) fail('Missing name');
    else pass(`name: "${manifest.name}"`);
    if (!manifest.version) fail('Missing version');
    else pass(`version: ${manifest.version}`);
  } else {
    // A manifest that the product exports: version is the format version.
    if (!SUPPORTED_FORMAT_VERSIONS.includes(manifest.version)) {
      fail(`version must be one of ${SUPPORTED_FORMAT_VERSIONS.join(', ')} (got ${JSON.stringify(manifest.version)})`);
    } else {
      pass(`format version: ${manifest.version}`);
    }
    if (!manifest.name) fail('Missing name');
    else pass(`name: "${manifest.name}"`);
  }
  if (manifest.exportedItems != null) {
    const result = ExportedItemsZchema.safeParse(manifest.exportedItems);
    if (result.success) {
      pass(`exportedItems (${Object.keys(result.data).length} items)`);
    } else {
      fail(`exportedItems: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')}`);
    }
  }
}

// 2. Validate individual agent files
console.log('\nValidating agents/...');
const agentsDir = path.join(ROOT, 'agents');
if (fs.existsSync(agentsDir)) {
  for (const file of fs.readdirSync(agentsDir).filter((f) => f.endsWith('.json'))) {
    const data = JSON.parse(fs.readFileSync(path.join(agentsDir, file), 'utf-8'));
    const result = AgentTemplateZchema.safeParse(data);
    if (result.success) {
      pass(`${file} (${result.data.commands.length} commands)`);
    } else {
      fail(`${file}: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')}`);
    }
  }
} else {
  pass('No agents/ directory (optional)');
}

// 3. Validate individual automation files
console.log('\nValidating automations/...');
const automationsDir = path.join(ROOT, 'automations');
if (fs.existsSync(automationsDir)) {
  for (const file of fs.readdirSync(automationsDir).filter((f) => f.endsWith('.json'))) {
    const data = JSON.parse(fs.readFileSync(path.join(automationsDir, file), 'utf-8'));
    const result = FlowTemplateV2Zchema.safeParse(data);
    if (result.success) {
      pass(`${file} (${result.data.actions.length} actions)`);
    } else {
      fail(`${file}: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')}`);
    }
  }
} else {
  pass('No automations/ directory (optional)');
}

// 4. Validate individual project files
console.log('\nValidating projects/...');
const projectsDir = path.join(ROOT, 'projects');
if (fs.existsSync(projectsDir)) {
  for (const file of fs.readdirSync(projectsDir).filter((f) => f.endsWith('.json'))) {
    const data = JSON.parse(fs.readFileSync(path.join(projectsDir, file), 'utf-8'));
    const result = projectFileSchema(data).safeParse(data);
    if (result.success) {
      pass(`${file}`);
    } else {
      fail(`${file}: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')}`);
    }
  }
} else {
  pass('No projects/ directory (optional)');
}

// 5. Validate the project templates and the agent teams of an exported kit
for (const [dir, schemaOf] of [
  ['templates', projectFileSchema],
  ['agent-teams', () => AgentTeamFileZchema],
] as const) {
  const fullPath = path.join(ROOT, dir);
  if (!fs.existsSync(fullPath)) continue;
  console.log(`\nValidating ${dir}/...`);
  for (const file of fs.readdirSync(fullPath).filter((f) => f.endsWith('.json'))) {
    const data = JSON.parse(fs.readFileSync(path.join(fullPath, file), 'utf-8'));
    const result = schemaOf(data).safeParse(data);
    if (result.success) {
      pass(`${file}`);
    } else {
      fail(`${file}: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')}`);
    }
  }
}

// 6. Validate individual app files (FileSystemTree)
console.log('\nValidating apps/...');
const appsDir = path.join(ROOT, 'apps');

/** The wrong nodes of a FileSystemTree, each with its place. The import refuses any other node. */
function treeErrors(tree: any, place = ''): string[] {
  if (tree == null || typeof tree !== 'object' || Array.isArray(tree)) {
    return [`${place === '' ? '' : `${place}: `}must be an object with files and directories`];
  }
  return Object.entries<any>(tree).flatMap(([name, node]) => {
    const here = place === '' ? name : `${place}/${name}`;
    const contents = node?.file?.contents;
    if (typeof contents === 'string') return [];
    if (contents?.type === 'base64' && typeof contents.base64 === 'string') return [];
    if (node?.directory != null) return treeErrors(node.directory, here);
    return [`${here}: must be { "file": { "contents": "..." } } or { "directory": { ... } }`];
  });
}

if (fs.existsSync(appsDir)) {
  // selectAppSources applies the rule that the directory wins, as in assemble.ts.
  const { sources, warnings } = selectAppSources(appsDir);
  for (const warning of warnings) console.warn(`  WARN: ${warning}`);
  for (const source of sources) {
    if (source.layout === 'json') {
      const file = `${source.name}.json`;
      const data = JSON.parse(fs.readFileSync(source.path, 'utf-8'));
      const problems = treeErrors(data);
      if (problems.length === 0) {
        const fileCount = JSON.stringify(data).split('"file"').length - 1;
        pass(`${file} (${fileCount} files)`);
      } else {
        fail(`${file}: ${problems.join(', ')}`);
      }
      continue;
    }
    // Format 1.1: each app is a directory of source files. assemble.ts reads it with the same function.
    const app = readAppDirectory(source.path, `apps/${source.name}`);
    for (const skipped of app.skipped) console.warn(`  WARN: skipped ${skipped}`);
    for (const error of app.errors) fail(error);
    if (app.errors.length === 0) {
      pass(`${source.name}/ (${app.fileCount} files${app.branding != null ? ', branding' : ''})`);
    }
  }
} else {
  pass('No apps/ directory (optional)');
}

// 7. Validate assembled workspace.json if it exists
const workspacePath = path.join(ROOT, 'dist', 'workspace.json');
if (fs.existsSync(workspacePath)) {
  console.log('\nValidating dist/workspace.json...');
  const bundle = JSON.parse(fs.readFileSync(workspacePath, 'utf-8'));
  const result = SpaceBundleDataZchema.safeParse(bundle);
  if (result.success) {
    const itemCount = Object.keys(result.data.items).length;
    pass(`SpaceBundleData valid (${itemCount} items)`);
  } else {
    for (const issue of result.error.issues) {
      fail(`${issue.path.join('.')}: ${issue.message}`);
    }
  }
}

// Summary
console.log('\n' + '='.repeat(50));
if (errors === 0) {
  console.log('All validations passed!');
  process.exit(0);
} else {
  console.error(`${errors} validation error(s) found.`);
  process.exit(1);
}
