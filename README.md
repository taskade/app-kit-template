# Taskade App Kit Template

A GitHub template for your own [Taskade Genesis](https://www.taskade.com/create?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) App Kit: projects, AI agents, automations and app UI as JSON files that you edit here and import into a Taskade workspace.

## Use this template

Click the green [**Use this template**](https://github.com/taskade/app-kit-template/generate) button at the top of this page, then **Create a new repository**. Or use the GitHub CLI:

```bash
gh repo create my-app-kit --template taskade/app-kit-template --private --clone
cd my-app-kit
```

Your copy starts with a clean history and is not a fork. Use `--public` for a public repository.

## Quick Start

```bash
# 1. Edit the JSON files in agents/, automations/, projects/ and apps/

# 2. Install dependencies
npm install

# 3. Assemble dist/workspace.json and validate every file
npm run build

# 4. Import into Taskade
TASKADE_API_TOKEN=tskdp_... TASKADE_WORKSPACE_ID=... npm run import

# Or export an existing workspace into this repo
TASKADE_API_TOKEN=tskdp_... TASKADE_WORKSPACE_ID=... npm run export
```

Steps 1 to 3 need no Taskade account. Step 4 and the export need a Personal Access Token, see [Environment Variables](#environment-variables).

`npm run import` sends `dist/workspace.json` to the bundle import route of the Taskade REST API. An import always creates new items. It does not overwrite an item that exists.

The plan of the target workspace sets what an import can hold. The public docs list the limits under [Import behavior](https://www.taskade.com/docs/guides/bundles?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template#import-behavior): for example, a Free workspace holds 1 agent, and an import with automations needs a paid plan. The example kit holds 2 agents and 2 automations.

Inside Taskade, an app also moves as one `.tsk` file. **Download .tsk** in the **Publish** menu of the app saves the file (Pro and above). **Import .tsk** in the **More** menu of the workspace header brings the file into a workspace. The scripts of this template use the JSON bundle and do not write a `.tsk` file. See [Export Apps as .tsk Files](https://www.taskade.com/learn/genesis/tsk-export?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template).

> Found a problem with the template or its scripts? [Open an issue in this repository](https://github.com/taskade/app-kit-template/issues). For a problem with the Taskade product, open an issue at [taskade/taskade](https://github.com/taskade/taskade/issues).

## Build it with your coding agent

A coding agent can change the files of this kit and work in your Taskade workspace. This repository has an [`AGENTS.md`](AGENTS.md) file with the rules for the JSON files.

- **One line.** Paste this line into your coding agent. The agent reads the setup file and adds the Taskade MCP server:
  ```text
  Set up Taskade for me. Read and follow https://www.taskade.com/SKILL.md
  ```
- **Hosted MCP server.** Add `https://www.taskade.com/mcp` to your agent and sign in. The server works on every Taskade plan, Free included, with a daily limit on calls. See the [hosted MCP docs](https://www.taskade.com/docs/mcp/hosted-mcp?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template).
- **Skills.** `npx skills add taskade/skills` installs the Taskade skills from [taskade/skills](https://github.com/taskade/skills).

<p align="center">
  <a href="https://www.taskade.com/create?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=app-kit-template"><img src="https://www.taskade.com/static_images/workspace-dna.gif" alt="One Taskade Genesis app and its parts: an event sign-up page with its AI assistant chat, the projects list, a table of registrations, three AI agents and a list of automations" width="640"></a>
</p>

## What is Workspace DNA?

[Taskade](https://www.taskade.com/?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) is an AI-native workspace where one prompt builds a running app with its own data, AI agents and automations.

[Taskade Genesis](https://www.taskade.com/create?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) turns one prompt into a running app: projects store the data, AI agents do the thinking, automations run the work across 100+ integrations, and the interface is built for you. This repo is a template for a Taskade Genesis App Kit. It stores the [**Workspace DNA**](https://docs.taskade.com/platform/workspace-dna) of one example app as files.

Workspace DNA has three parts: Memory, Intelligence and Execution. The app interface sits on top of them:

| Layer | Folder | What it does |
|-------|--------|-------------|
| **Memory** | `projects/` | Structured data: task trees, checklists, notes |
| **Intelligence** | `agents/` | AI agents with custom commands and personas |
| **Execution** | `automations/` | Trigger-action workflows connecting services |
| **Interface** | `apps/` | Taskade Genesis app UI: React components that the app engine runs |

This repo contains one JSON file per DNA item, in the same format that the Taskade bundle import and export API uses. No build toolchain required to understand or edit.

## Repo Structure

```
app-kit-template/
├── AGENTS.md                  # Rules for coding agents
├── manifest.json              # App metadata (name, version, author)
├── agents/
│   ├── research-agent.json    # AI research analyst (3 commands)
│   └── content-writer.json    # AI content writer (3 commands)
├── automations/
│   ├── weekly-digest.json     # Webhook → AI summarization
│   └── new-task-notification.json  # Webhook → Slack notification
├── projects/
│   ├── getting-started.json   # Onboarding checklist
│   └── roadmap.json           # Product roadmap with phases
├── apps/
│   └── hello-world.json       # Sample Taskade Genesis app (React + Tailwind)
├── docs/
│   └── APP-KIT-SPEC.md        # The kit format: folders, manifest, app layouts
├── fixtures/
│   └── exported-kit/          # A small kit in the layout that Export to GitHub writes
├── media/
│   └── icon.svg               # App icon
├── scripts/
│   ├── assemble.ts            # Combines folders → workspace.json
│   ├── validate.ts            # Validates against SpaceBundleData schema
│   ├── import.ts              # Uploads to Taskade via API
│   ├── export.ts              # Downloads a workspace via API
│   ├── app-directory.ts       # Reads an app directory (apps/<id>/) for assemble and validate
│   ├── kit-items.ts           # The item types, each with its folder and its file format
│   ├── test.ts                # Tests assemble and validate on fixtures/exported-kit
│   └── test-round-trip.ts     # Tests export, build and import against a mock API
└── dist/                      # (generated) assembled bundle
    └── workspace.json
```

## How It Maps to Taskade

Each folder maps to one part of a Taskade workspace:

```
GitHub Repo                    Taskade Workspace
═══════════                    ═════════════════
agents/*.json          ──►     AI agents
automations/*.json     ──►     Automations
projects/*.json        ──►     Projects
apps/*.json, apps/*/   ──►     Taskade Genesis app UI
templates/*.json       ──►     Project templates
agent-teams/*.json     ──►     Agent teams
```

Each JSON file is the same data shape that the Taskade bundle API uses (`SpaceBundleData` v1). You can:
- **Export** a workspace from Taskade → get these JSON files
- **Edit** the JSON files in any editor
- **Import** back into Taskade → get a working workspace

[docs/APP-KIT-SPEC.md](docs/APP-KIT-SPEC.md) describes the full kit format, with both app layouts: `apps/<id>.json` and the `apps/<id>/` directory that Export to GitHub writes.

Each published App Kit in the [Taskade App Factory](https://www.taskade.com/apps?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) shows the same parts, with a **Clone App Kit** button that copies them into your workspace:

<p align="center">
  <a href="https://www.taskade.com/apps?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=app-kit-template"><img src="https://www.taskade.com/static_images/newsletter-gifs/2026-04-14-app-kits-share-publish.gif" alt="An App Kit page in the Taskade App Factory: the Recipe Planner Studio app beside its projects, agents, automations and media, with a Clone App Kit button" width="640"></a>
</p>

## Scripts

| Command | What it does |
|---------|-------------|
| `npm run export` | Pull a workspace into the kit folders. The kit files that were there move to `dist/replaced-<time>/` (bundle export needs the Pro plan or higher, see [pricing](https://www.taskade.com/pricing?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template)) |
| `npm run validate` | Validates all JSON files against Taskade schemas |
| `npm run assemble` | Combines all items into `dist/workspace.json` |
| `npm run build` | Assemble + validate (both steps) |
| `npm run import` | Upload `workspace.json` to a Taskade workspace |
| `npm test` | Tests the scripts on `fixtures/exported-kit`, and runs an export, build and import against a mock API |

## Creating Your Own App

1. **Add an agent**: Create `agents/my-agent.json` with an `AgentTemplate`:
   ```json
   {
     "version": "1",
     "name": "My Agent",
     "commands": [
       { "id": "default", "name": "Default", "prompt": "You are a helpful assistant.", "mode": "default" }
     ]
   }
   ```

2. **Add an automation**: Create `automations/my-flow.json` with a `FlowTemplateV2`:
   ```json
   {
     "version": "2",
     "flowTitle": "My Flow",
     "trigger": { "type": "WEBHOOK", "valid": true, "settings": {} },
     "actions": []
   }
   ```

3. **Add a project**: Create `projects/my-project.json` with a taskast `Root`:
   ```json
   {
     "type": "root",
     "children": [{
       "type": "text",
       "id": "root",
       "text": { "ops": [{ "insert": "My Project\n" }] },
       "children": []
     }]
   }
   ```

4. **Add a Taskade Genesis app**: Create `apps/my-app.json` with a `FileSystemTree`:
   ```json
   {
     "src": {
       "directory": {
         "App.tsx": {
           "file": {
             "contents": "import * as React from 'react';\nexport default function App() {\n  return <div>Hello World</div>;\n}\n"
           }
         }
       }
     }
   }
   ```
   The file system tree mirrors the file structure of a Taskade Genesis app. Each file node has `{ file: { contents: "..." } }` and directories use `{ directory: { ... } }`.

5. Run `npm run build` to assemble and validate.

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `TASKADE_API_TOKEN` | For import and export | Personal Access Token (`tskdp_...`) |
| `TASKADE_WORKSPACE_ID` | For import and export | Target or source workspace ID |
| `TASKADE_API_URL` | No | API base URL (default: `https://www.taskade.com`) |

Get your API token at [taskade.com/settings/api](https://www.taskade.com/settings/api).

## Related

- [Build an app with Taskade Genesis](https://www.taskade.com/create?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template)
- [AI app builder](https://www.taskade.com/ai/apps?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template)
- [AI agents](https://www.taskade.com/ai/agents?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template)
- [Taskade App Factory: App Kits you can clone](https://www.taskade.com/apps?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template)
- [Hosted MCP server](https://www.taskade.com/docs/mcp/hosted-mcp?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) at `https://www.taskade.com/mcp`, on every Taskade plan, Free included
- [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template): the bundle format, and the import and export routes
- [GitHub Import & Export](https://docs.taskade.com/taskade-genesis/genesis/github-import-export): export an app from Taskade to a GitHub repo, and import it back
- [Taskade API Docs](https://www.taskade.com/api/documentation/v1?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template)

Related repositories: [taskade/mcp](https://github.com/taskade/mcp) (MCP server and agent plugin) · [taskade/skills](https://github.com/taskade/skills) (agent skills) · [taskade/tasks.md](https://github.com/taskade/tasks.md) (the TASKS.md format) · [taskade/awesome-vibe-coding](https://github.com/taskade/awesome-vibe-coding) (tools and resources) · [taskade/docs](https://github.com/taskade/docs) (source of docs.taskade.com)

## License

MIT

---

[Build an app from a prompt](https://www.taskade.com/create?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) · [Taskade App Factory](https://www.taskade.com/apps?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) · [Docs](https://www.taskade.com/docs?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) · [Agent skills](https://github.com/taskade/skills) · [MCP server](https://github.com/taskade/mcp)
