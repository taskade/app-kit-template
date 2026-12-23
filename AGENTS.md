# AGENTS.md

This repository contains a Taskade Genesis App Kit — a collection of AI agents, automations, and projects that form a portable "Workspace DNA" bundle.

This repository is a GitHub template. A person makes a copy with **Use this template**, changes the JSON files, runs `npm run build`, and imports the result into a Taskade workspace with `npm run import`. The steps are in `README.md`.

## For AI Assistants

When working with this repo:

1. **JSON files are the source of truth.** Each file in `agents/`, `automations/`, and `projects/` is a standalone JSON definition that maps directly to Taskade's internal data model.

2. **Do not invent new schema fields.** The JSON shapes are defined by Taskade's Zod schemas (`AgentTemplate`, `FlowTemplateV2`, `TaskastRoot`). Only use documented fields.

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
