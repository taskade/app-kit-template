# App Kit format

This page describes the files of a Taskade App Kit and what the scripts in this repository do with them. The public Taskade docs are the source for each product fact:

- [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles): the bundle format, the API routes and the plan limits.
- [GitHub Import & Export](https://github.com/taskade/docs/blob/main/genesis-living-system-builder/genesis/github-import-export.md): the "Export to GitHub" and "Import from GitHub" steps in the product.

## Three forms of one kit

| Form | What it is | Who writes it |
| --- | --- | --- |
| Repository | The folders below, in a GitHub repository | "Export to GitHub", or you by hand |
| `.tsk` or `.zip` | A ZIP archive of the same folders | The ZIP export of the API |
| JSON bundle (`SpaceBundleData`) | One JSON object with `version: "1"` and `items` | `npm run assemble` writes it to `dist/workspace.json` |

`npm run import` sends the JSON bundle to [`POST /api/v1/bundles/{workspaceId}/import`](https://www.taskade.com/docs/rest/bundle-import). `npm run export` reads [`GET /api/v1/bundles/{spaceId}/export`](https://www.taskade.com/docs/rest/bundle-export). The Action API v2 has the same operations (`importBundle`, `exportBundle`) in beta.

## Folders

| Path | Holds | Read by these scripts |
| --- | --- | --- |
| `manifest.json` | Kit metadata, see [Manifest](#manifest) | Yes |
| `projects/{id}.json` | One project | Yes |
| `agents/{id}.json` | One AI agent (`AgentTemplate`, `version: "1"`) | Yes |
| `automations/{id}.json` | One automation (`FlowTemplateV2`, `version: "2"`) | Yes |
| `apps/{id}.json` | One app, format 1.0, see [Apps](#apps) | Yes |
| `apps/{id}/**` | One app, format 1.1, see [Apps](#apps) | Yes |
| `templates/{id}.json` | One project template | No: `assemble` shows a warning |
| `agent-teams/{id}.json` | One agent team | No: `assemble` shows a warning |
| `media/{mediaId}/metadata.json` and `media/{mediaId}/{file}` | One media file and its metadata | No: the JSON import does not accept media. Use the ZIP import for media |

## Manifest

A manifest that the product exports holds `version`, `exportedAt`, `spaceId`, `spaceMetadata`, `name` and `description`. There, `version` is the format version: `"1.0"` or `"1.1"`. The import accepts both. Version 1.1 is the current export version.

The manifest of this template has a different shape. `formatVersion` holds the format, and `version` holds the version of your kit. The other fields are `name`, `author`, `description`, `tags`, `icon` and `minPlatformVersion`.

`npm run validate` checks the manifest:

- If `formatVersion` is present, `name` and `version` must be present.
- If `formatVersion` is not present, `version` must be `"1.0"` or `"1.1"`, and `name` must be present.

`npm run assemble` puts `name` and `description` in `dist/workspace.json`. The JSON import drops these two keys, and it accepts no other manifest field. Thus `assemble` copies the full manifest, with `version` and `minPlatformVersion`, to `dist/manifest.json` and does not send it.

## Projects

A project file is a project root (`type: "root"` with exactly one child node). A file can also wrap the root as `{ "root": ..., "preferences": ..., "pinnedAt": ... }`. The scripts read both forms.

## Apps

An app is the source of a Taskade Genesis app. It has two layouts:

- **Format 1.0**: `apps/{id}.json` holds the full app as one `FileSystemTree`. A file is `{ "file": { "contents": "..." } }`, and a directory is `{ "directory": { ... } }`. The example in this repository, `apps/hello-world.json`, uses this layout.
- **Format 1.1**: `apps/{id}/` is a directory of real source files, for example `apps/{id}/src/App.tsx`. "Export to GitHub" writes this layout. `fixtures/exported-kit/` holds a small example.

For format 1.1, `npm run assemble` makes the `FileSystemTree` from the files:

- A file that is valid UTF-8 text with no null byte becomes a string.
- Any other file becomes `{ "type": "base64", "base64": "..." }`.
- `apps/{id}/.taskade/branding.json` becomes the `branding` of the app, not a source file.
- `assemble` skips `node_modules` and `.DS_Store`.

If `apps/{id}.json` and `apps/{id}/` both exist, `assemble` uses the directory, as the product import does.

## Item ids

Each item in the JSON bundle has an id. An import always creates new resources and never overwrites a project, an agent or an app. The importer maps the source ids in the bundle to the ids of the new resources. Thus an id in a kit is a key inside the kit only.

`npm run assemble` makes the ids as follows:

- If the manifest has `formatVersion` (this template), an id is the file name with a type prefix: `agent-`, `flow-`, `proj-` or `app-`. Example: `agents/research-agent.json` gives `agent-research-agent`.
- If the manifest has no `formatVersion` (an exported kit), an id is the file name, as in the product import. The references between items then stay correct.

## Not in a kit

An export does not hold:

- API tokens or the credentials of connected accounts
- Live state, for example the users who are online
- Workspace settings
- The accounts of app users
- Billing and plan state

Thus an automation that uses a connected account needs that account again in the target workspace.

## Plan limits

The import checks the plan of the target workspace before it creates anything. A bundle over a limit gets `402` with `code: "PAYMENT_REQUIRED"`.

| Bundle content | Limit on the target workspace |
| --- | --- |
| AI agents | Free holds 1 agent. Starter holds 3 agents at the base level, and a higher plan level multiplies that. Pro and above have no limit |
| Taskade Genesis apps | Free holds 3 apps. Starter and above have no limit |
| Automations | Every paid plan. A Free workspace cannot import a kit that holds automations |
| Agent teams | Pro and above |

A bundle of only projects, templates and media imports on every plan. Export needs the Pro plan or higher. The [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles#import-behavior) page has the current limits.
