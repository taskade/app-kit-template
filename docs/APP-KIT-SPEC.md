# App Kit format

This page describes the files of a Taskade App Kit and what the scripts in this repository do with them. The public Taskade docs are the source for each product fact:

- [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles): the bundle format, the API routes and the plan limits.
- [GitHub Import & Export](https://github.com/taskade/docs/blob/main/genesis-living-system-builder/genesis/github-import-export.md): the "Export to GitHub" and "Import from GitHub" steps in the product.

## Three forms of one kit

| Form | What it is | Who writes it |
| --- | --- | --- |
| Repository | The folders below, in a GitHub repository | "Export to GitHub", or you by hand |
| `.tsk` or `.zip` | A ZIP archive of the folders, see [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles) | The ZIP export. These scripts do not read it |
| JSON bundle (`SpaceBundleData`) | One JSON object with `version: "1"` and `items` | `npm run assemble` writes it to `dist/workspace.json` |

`npm run import` sends the JSON bundle to [`POST /api/v1/bundles/{workspaceId}/import`](https://www.taskade.com/docs/rest/bundle-import). `npm run export` reads [`GET /api/v1/bundles/{spaceId}/export`](https://www.taskade.com/docs/rest/bundle-export). The Action API v2 also has bundle operations, see [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles).

## Folders

| Path | Holds | Read by these scripts |
| --- | --- | --- |
| `manifest.json` | Kit metadata, see [Manifest](#manifest) | Yes |
| `projects/{id}.json` | One project | Yes |
| `agents/{id}.json` | One AI agent (`AgentTemplate`, `version: "1"`) | Yes |
| `automations/{id}.json` | One automation (`FlowTemplateV2`, `version: "2"`) | Yes |
| `apps/{id}.json` | One app, format 1.0, see [Apps](#apps) | Yes |
| `apps/{id}/**` | One app, format 1.1, see [Apps](#apps) | Yes |
| `templates/{id}.json` | One project template, see [Projects and templates](#projects-and-templates) | Yes |
| `agent-teams/{id}.json` | One agent team, see [Agent teams](#agent-teams) | Yes |
| `media/{mediaId}/metadata.json` and `media/{mediaId}/{file}` | One media file and its metadata | No: `assemble` shows a warning. For media, see [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles) |

## Manifest

From a manifest that the product exports, these scripts read `version`, `name` and `description`. The export can write more fields. In that manifest, `version` is the format version, and `validate` accepts `"1.0"` and `"1.1"`.

The manifest of this template has a different shape. `formatVersion` holds the format, and `version` holds the version of your kit. The other fields are `name`, `author`, `description`, `tags`, `icon` and `minPlatformVersion`.

`npm run validate` checks the manifest:

- If `formatVersion` is present, `name` and `version` must be present.
- If `formatVersion` is not present, `version` must be `"1.0"` or `"1.1"`, and `name` must be present.

`npm run export` adds `exportedItems` to the manifest. It has one entry for each exported item, with the item id as the key. The entry holds the fields that the file of the item has no place for: `type`, `rank`, `dependsOn` and the `branding` of an app. `npm run assemble` puts them back.

`npm run assemble` puts `name` and `description` in `dist/workspace.json`. It copies the full manifest, with `version` and `minPlatformVersion`, to `dist/manifest.json` and does not send the other fields. The [import route](https://www.taskade.com/docs/rest/bundle-import) lists the fields that it accepts.

## Projects and templates

A project file is a project root (`type: "root"` with exactly one child node). A file can also wrap the root as `{ "root": ..., "preferences": ..., "pinnedAt": ... }`. The scripts read both forms. The files in `templates/` have the same two forms.

## Agent teams

An agent team file is `{ "name": ..., "data": ..., "agentIds": [...] }`. `agentIds` holds the item ids of the agents in the team. For `data`, see [Agent team items](https://www.taskade.com/docs/guides/bundles#agent-team-items).

## Apps

An app is the source of a Taskade Genesis app. It has two layouts:

- **Format 1.0**: `apps/{id}.json` holds the full app as one `FileSystemTree`. A file is `{ "file": { "contents": "..." } }`, and a directory is `{ "directory": { ... } }`. `npm run validate` checks each node, and an error names its place in the tree. The example in this repository, `apps/hello-world.json`, uses this layout.
- **Format 1.1**: `apps/{id}/` is a directory of real source files, for example `apps/{id}/src/App.tsx`. "Export to GitHub" writes this layout. `fixtures/exported-kit/` holds a small example.

For format 1.1, `npm run assemble` makes the `FileSystemTree` from the files. `npm run validate` reads the directory with the same rules:

- A file that is valid UTF-8 text with no null byte becomes a string.
- Any other file becomes `{ "type": "base64", "base64": "..." }`.
- `apps/{id}/.taskade/branding.json` becomes the `branding` of the app, not a source file. It must be a JSON object.
- The scripts skip each file or directory with one of these names: `.git`, `node_modules`, `dist`, `.DS_Store`, `.env`, and each name that starts with `.env.`. They also skip each symbolic link. They print a warning for each skipped path.
- An app directory must hold at least one source file. `.taskade/branding.json` is not a source file.

If `apps/{id}.json` and `apps/{id}/` both exist, the scripts print a warning and use the directory. They do not read the JSON file.

## Item ids

Each item in the JSON bundle has an id. Other items use this id for their links. For example, an automation names the agent that it asks, and an agent names the projects that it uses as knowledge. For what an import does with the items, see [Import behavior](https://www.taskade.com/docs/guides/bundles#import-behavior).

`npm run assemble` makes the ids as follows:

- An item that `npm run export` wrote keeps its id. The file name is the id, and `exportedItems` in the manifest lists it.
- If the manifest has no `formatVersion` (a kit from "Export to GitHub"), the file name is the id too.
- Any other file gets an id with a type prefix: `agent-`, `flow-`, `proj-`, `template-`, `app-` or `team-`. Example: `agents/research-agent.json` gives `agent-research-agent`.

Do not rename the file of an exported item, because the links to its id break. `assemble` warns about each exported item that has no file. If two files have the same id, `assemble` stops with an error.

The items keep the order of the export, and new items follow them. A project comes before an agent that uses it as knowledge, because the import links the agent to that project when it creates the agent.

## Export with the script

`npm run export` replaces the kit in this repository with the items of a workspace:

1. It writes one file for each agent, automation, project, project template, app and agent team.
2. It moves the item files that were in these folders to `dist/replaced-<time>/`. A file with the same content stays. A file that is not an item, for example `projects/README.md`, stays too.
3. It adds `exportedItems` to `manifest.json`. The other manifest fields stay, because the JSON export holds no name and no description.
4. It writes the same bundle to `dist/workspace.json`, so `npm run import` can send it at once.

It skips media and each item type that it does not know, with a warning. It writes an app as one JSON file (format 1.0).

## Not in a kit

An export does not hold:

- API tokens or the credentials of connected accounts
- Live state, for example the users who are online
- Workspace settings
- The accounts of app users
- Billing and plan state

Thus an automation that uses a connected account needs that account again in the target workspace.

## Plan limits

The import and the export check the plan of the workspace. The limits for agents, apps, automations and agent teams are on the [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles#import-behavior) page. These scripts do not check them.
