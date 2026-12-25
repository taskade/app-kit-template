# AGENTS.md

This repository contains a Taskade Genesis App Kit — a collection of AI agents, automations, and projects that form a portable "Workspace DNA" bundle.

This repository is a GitHub template. A person makes a copy with **Use this template**, changes the JSON files, runs `npm run build`, and imports the result into a Taskade workspace with `npm run import`. The steps are in `README.md`.

## Commands

| Command | What it does |
|---------|-------------|
| `npm install` | Installs the dependencies. The scripts need Node.js 20.11 or later |
| `npm run build` | Assembles `dist/workspace.json` and validates every file. It needs no Taskade account |
| `npm run validate` | Validates every file, and the assembled bundle if it exists |
| `npm run import` | Creates every item of `dist/workspace.json` in a live workspace. It needs `TASKADE_API_TOKEN` and `TASKADE_WORKSPACE_ID` |
| `npm run export` | Writes a workspace into the kit folders. It needs the same two variables, and the Pro plan or higher |

- Ask the user before you run `npm run import`. An import always creates new items, so a second import creates every item a second time.
- Commit or copy the kit files before you run `npm run export`. It writes into the same folders.
- Never write a token into a file, a commit or a log. Read it from the environment.

## For AI Assistants

When working with this repo:

1. **JSON files are the source of truth.** Each file in `agents/`, `automations/`, `projects/` and `apps/` is a standalone JSON definition of one item in a Taskade workspace.

2. **Do not invent new schema fields.** Use only the fields in the example files and in the [bundle format](https://www.taskade.com/docs/guides/bundles.md):
   - Agent (`AgentTemplate`): `version: "1"` and `commands`
   - Automation (`FlowTemplateV2`): `version: "2"`, `trigger` and `actions`
   - Project (taskast `Root`): `type: "root"` and `children` with exactly one node
   - App (`FileSystemTree`): `{ "file": { "contents": "..." } }` for a file, `{ "directory": { ... } }` for a directory

3. **Validate after changes.** Always run `npm run validate` after modifying any JSON file to catch schema violations early.

4. **Agent commands** are the core unit of agent behavior. Each command has:
   - `id`: snake_case identifier
   - `name`: Human-readable title case
   - `prompt`: Direct instruction to the agent (min 30 words recommended)
   - `mode`: `default`, `plan-and-execute-v1`, or `plan-and-execute-v2`

5. **Project nodes** use the taskast format (similar to Quill Delta). Every text node needs:
   - `type: "text"`
   - `text.ops` array ending with `{ "insert": "\n" }`
   - `children` array (can be empty)

6. **Exported files keep their names.** After `npm run export`, the file name of an item is its id, and other items use this id for their links. Do not rename these files. When you delete one, delete its entry in `exportedItems` in `manifest.json` too.

## Project Structure

- `agents/*.json` — AI agent definitions (AgentTemplate v1)
- `automations/*.json` — Automation flow definitions (FlowTemplateV2)
- `projects/*.json` — Project content trees (taskast Root)
- `apps/*.json` — Taskade Genesis app UI (FileSystemTree)
- `manifest.json` — App metadata
- `docs/APP-KIT-SPEC.md` — The kit format: each folder, the item ids and what an export writes
- `scripts/` — Build, validate, and import tooling

## Work in a Taskade workspace

The commands above work on the files of this kit. To read or change a live workspace with your own tools, use one of these:

- The setup file: read and follow https://www.taskade.com/SKILL.md
- The hosted MCP server: `https://www.taskade.com/mcp`. The user signs in. It works on every Taskade plan, Free included.
- The Taskade skills: `npx skills add taskade/skills`
- From a terminal: `npx -y @taskade/cli plug` lists the AI clients on the computer and the command to connect each one. It changes nothing.
