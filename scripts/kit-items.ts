/**
 * The item types of the JSON bundle, each with its folder in the kit. export.ts splits an item into
 * its file and the rest, and assemble.ts joins the two again. Thus an exported item comes back with
 * the same id and the same fields.
 */

export type Fields = Record<string, unknown>;

export interface ItemKind {
  /** The folder of the kit that holds the files. */
  dir: string;
  /** The name in the count line of assemble. */
  label: string;
  /** The `type` of the bundle item. */
  type: string;
  /** The field of the bundle item that repeats its id. */
  idField: string;
  /** The id prefix of a file that npm run export did not write: agent-<file name>. */
  prefix: string;
  /** The field that fills the file when no other field is set. An agent team has none. */
  body?: string;
  /** Every field that the file can hold. */
  fields: string[];
}

const PROJECT_FIELDS = ['root', 'preferences', 'pinnedAt'];

export const ITEM_KINDS: ItemKind[] = [
  { dir: 'agents', label: 'Agents', type: 'space-bundle-agent-item', idField: 'agentId', prefix: 'agent', body: 'template', fields: ['template'] },
  { dir: 'automations', label: 'Automations', type: 'space-bundle-flow-item', idField: 'flowId', prefix: 'flow', body: 'template', fields: ['template'] },
  { dir: 'projects', label: 'Projects', type: 'space-bundle-project-item', idField: 'projectId', prefix: 'proj', body: 'root', fields: PROJECT_FIELDS },
  { dir: 'templates', label: 'Templates', type: 'space-bundle-template-item', idField: 'projectId', prefix: 'template', body: 'root', fields: PROJECT_FIELDS },
  { dir: 'apps', label: 'Apps', type: 'space-bundle-app-item', idField: 'appId', prefix: 'app', body: 'files', fields: ['files'] },
  { dir: 'agent-teams', label: 'Agent teams', type: 'space-bundle-agent-team-item', idField: 'agentTeamId', prefix: 'team', fields: ['name', 'data', 'agentIds'] },
];

/**
 * Splits a bundle item into the content of its file and the rest. The rest (type, rank, dependsOn,
 * branding and any other field) has no place in the file, so it goes into manifest.json.
 */
export function splitItem(kind: ItemKind, item: Fields): { file: unknown; rest: Fields } {
  const inFile: Fields = {};
  const rest: Fields = {};
  for (const [key, value] of Object.entries(item)) {
    if (kind.fields.includes(key)) inFile[key] = value;
    else if (key !== kind.idField) rest[key] = value;
  }
  const bodyOnly = kind.body != null && Object.keys(inFile).every((key) => key === kind.body);
  return { file: bodyOnly ? inFile[kind.body!] : inFile, rest };
}

/** The bundle fields that a file holds. The reverse of splitItem. */
export function fieldsOfFile(kind: ItemKind, data: any): Fields {
  const wrapped = kind.body == null || (kind.fields.length > 1 && data?.[kind.body] != null);
  if (!wrapped) return { [kind.body!]: data };
  return Object.fromEntries(kind.fields.filter((key) => data?.[key] !== undefined).map((key) => [key, data[key]]));
}
