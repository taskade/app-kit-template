# Taskade App Kit Template

A GitHub template for your own [Taskade Genesis](https://www.taskade.com/create?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) App Kit: projects, AI agents, automations and app UI as JSON files that you edit here and import into a Taskade workspace.

It is the starter kit for an AI app that you keep in Git. Change the files by hand or with a coding agent, check them with one command, and import the result.

[Quick Start](#quick-start) · [What is in the kit](#what-is-in-the-kit) · [Build it with your coding agent](#build-it-with-your-coding-agent) · [FAQ](#faq) · [Docs and links](#docs-and-links)

## Quick Start

**1. Make your copy.** Click the green [**Use this template**](https://github.com/taskade/app-kit-template/generate) button at the top of this page, then **Create a new repository**. Or use the GitHub CLI:

```bash
gh repo create my-app-kit --template taskade/app-kit-template --private --clone
cd my-app-kit
```

**2. Edit and build.** Change the JSON files in `agents/`, `automations/`, `projects/` and `apps/`. Then assemble `dist/workspace.json` and validate every file:

```bash
npm install
npm run build
```

**3. Import it into Taskade.** Create a Personal Access Token at [taskade.com/settings/api](https://www.taskade.com/settings/api). Then send the kit to your workspace:

```bash
TASKADE_API_TOKEN=tskdp_... TASKADE_WORKSPACE_ID=... npm run import
```

Steps 1 and 2 need no Taskade account. The scripts need Node.js 20.11 or later. Your copy starts with a clean history and is not a fork.

`README.md`, `llms.txt` and `context7.json` describe this template. Change or delete them in your copy.

## What is in the kit

The example kit is one small app with its data, its AI agents and its automations. Each folder holds one layer of [**Workspace DNA**](https://docs.taskade.com/platform/workspace-dna):

| Folder | Layer | In the example kit | What you get after the import |
|--------|-------|--------------------|-------------------------------|
| `projects/` | **Memory**: structured data in task trees, checklists and notes | A getting-started checklist and a product roadmap | 2 new projects |
| `agents/` | **Intelligence**: AI agents with their own commands and personas | A research agent and a content writer, with 3 commands each | 2 new AI agents |
| `automations/` | **Execution**: a trigger and the actions that follow | A weekly digest and a Slack notification | 2 new automations, off until you turn them on |
| `apps/` | **Interface**: the app UI, React components that the app engine runs | A Hello World app (React + Tailwind) | 1 new app |

`npm run import` prints the answer of the Taskade API, with the number of projects, agents, automations and apps that it created. An import always creates new items. It does not overwrite an item that exists.

The two automations start from a webhook, so they [stay off after the import](https://www.taskade.com/docs/guides/bundles?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template#import-behavior). A webhook trigger needs Pro or above, and the Slack step needs your Slack account.

The example holds 2 agents and 2 automations, so its import needs a paid plan. For a smaller kit, see [Does it work on the Free plan?](#does-it-work-on-the-free-plan)

<p align="center">
  <a href="https://www.taskade.com/create?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=app-kit-template"><img src="https://www.taskade.com/static_images/workspace-dna.gif" alt="One Taskade Genesis app and its parts: an event sign-up page with its AI assistant chat, the projects list, a table of registrations, three AI agents and a list of automations" width="640"></a>
</p>

## Build it with your coding agent

A coding agent can change the files of this kit and work in your Taskade workspace. This repository has an [`AGENTS.md`](AGENTS.md) file with the rules for the JSON files.

- **One line.** Paste this line into your coding agent. The agent reads the setup file and adds the Taskade MCP server:
  ```text
  Set up Taskade for me. Read and follow https://www.taskade.com/SKILL.md
  ```
- **Hosted MCP server.** Add `https://www.taskade.com/mcp` to your agent and sign in. The server works on every Taskade plan, Free included, with a daily limit on calls. See the [hosted MCP docs](https://www.taskade.com/docs/mcp/hosted-mcp?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template).
- **From a terminal.** `npx @taskade/cli plug` lists the AI clients on your computer and the command to connect each one to the hosted server. Source: [taskade/cli](https://github.com/taskade/cli).
- **Skills.** `npx skills add taskade/skills` installs the Taskade skills from [taskade/skills](https://github.com/taskade/skills).

## What is Workspace DNA?

[Taskade](https://www.taskade.com/?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) is an AI-native workspace where one prompt builds a running app with its own data, AI agents and automations.

[Taskade Genesis](https://www.taskade.com/create?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) turns one prompt into a running app: projects store the data, AI agents do the thinking, automations run the work across 100+ integrations, and the interface is built for you. These parts are the Workspace DNA of the app: Memory, Intelligence and Execution, with the interface on top. An App Kit packs them, so you can copy the app, keep it in Git and import it again.

This repo contains one JSON file per DNA item, in the same format that the Taskade bundle import and export API uses. No build toolchain required to understand or edit.

## Repo Structure

```
app-kit-template/
├── AGENTS.md                  # Rules for coding agents
├── llms.txt                   # The same facts in short, for AI assistants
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
| `TASKADE_API_TOKEN` | For import and export | Personal Access Token (`tskdp_...`). Create it at [taskade.com/settings/api](https://www.taskade.com/settings/api) |
| `TASKADE_WORKSPACE_ID` | For import and export | Target or source workspace ID. It is the last part of the workspace URL, `https://www.taskade.com/spaces/<workspace-id>` |
| `TASKADE_API_URL` | No | API base URL (default: `https://www.taskade.com`) |

## FAQ

### What is a Taskade Genesis App Kit?

An App Kit is a Taskade Genesis app that you can copy: the app UI with its projects, AI agents and automations. In the [Taskade App Factory](https://www.taskade.com/apps?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template), people open a live app, look at its parts and clone a copy into their own workspace. This template holds the same parts as JSON files in a GitHub repository.

### How do I import the kit into Taskade?

Run `npm run build`, then run `npm run import` with `TASKADE_API_TOKEN` and `TASKADE_WORKSPACE_ID`. The script sends `dist/workspace.json` to the [bundle import route](https://www.taskade.com/docs/rest/bundle-import?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) of the Taskade REST API. Taskade checks the plan of the workspace, then it creates each item.

### Does it work on the Free plan?

Yes, for a smaller kit. A Free workspace holds 1 agent and 3 apps, and it cannot import automations. A kit with only projects imports on every plan.

To import the example on Free, delete one file in `agents/` and both files in `automations/`, then run `npm run build` again. The limits of each plan are under [Import behavior](https://www.taskade.com/docs/guides/bundles?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template#import-behavior) in the docs. An export needs Pro or above.

### Do I need to write code?

Not for the projects, the AI agents and the automations. They are JSON files with names, prompts and tasks, and you can edit them in any editor or on GitHub. Only the app UI in `apps/` is React code. A [coding agent](#build-it-with-your-coding-agent) can change all of these files for you.

### Can I start from an app that I already have?

Yes. `npm run export` writes the projects, AI agents, automations and app of a workspace into these folders. It needs Pro or above. Inside Taskade, **Export to GitHub** writes an app to its own repository, see [GitHub Import & Export](https://docs.taskade.com/taskade-genesis/genesis/github-import-export).

### What is the difference between this kit and a `.tsk` file?

Both hold the parts of one app. A `.tsk` file is one archive, and it also holds the media files. **Download .tsk** in the **Publish** menu of the app saves it (Pro and above). **Import .tsk** in the **More** menu of the workspace header brings it into a workspace.

The scripts of this template use the JSON bundle, which you can read and compare in Git. The JSON bundle holds no media, and the scripts do not write a `.tsk` file. See [Export Apps as .tsk Files](https://www.taskade.com/learn/genesis/tsk-export?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template).

### Does the kit hold my API keys or connected accounts?

No. An export leaves out API tokens, app secrets and the credentials of connected accounts. After an import, connect your own accounts in Taskade. The scripts read your token from the environment, so you never write it into a file of the kit.

## Docs and links

- **App Kits:** [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) (the bundle format, and the import and export routes) · [GitHub Import & Export](https://docs.taskade.com/taskade-genesis/genesis/github-import-export) (export an app from Taskade to a GitHub repo, and import it back) · [App Kits you can clone](https://www.taskade.com/apps?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) in the Taskade App Factory
- **Taskade Genesis:** [Build an app from a prompt](https://www.taskade.com/create?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) · [AI app builder](https://www.taskade.com/ai/apps?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) · [AI agents](https://www.taskade.com/ai/agents?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template)
- **For AI clients:** [Hosted MCP server](https://www.taskade.com/docs/mcp/hosted-mcp?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) at `https://www.taskade.com/mcp`, on every Taskade plan, Free included · [taskade/mcp](https://github.com/taskade/mcp) (MCP server and agent plugin) · [taskade/skills](https://github.com/taskade/skills) (agent skills) · [taskade/cli](https://github.com/taskade/cli) (connect an AI client from a terminal)
- **API:** [Developer docs](https://www.taskade.com/docs?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) · [Taskade API Docs](https://www.taskade.com/api/documentation/v1?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template)
- **More repositories:** [taskade/tasks.md](https://github.com/taskade/tasks.md) (the TASKS.md format) · [taskade/awesome-vibe-coding](https://github.com/taskade/awesome-vibe-coding) (tools and resources) · [taskade/docs](https://github.com/taskade/docs) (source of docs.taskade.com)

Found a problem with the template or its scripts? [Open an issue in this repository](https://github.com/taskade/app-kit-template/issues). For a problem with the Taskade product, open an issue at [taskade/taskade](https://github.com/taskade/taskade/issues).

## License

[MIT](LICENSE)

---

[Build an app from a prompt](https://www.taskade.com/create?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) · [Taskade App Factory](https://www.taskade.com/apps?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) · [Docs](https://www.taskade.com/docs?utm_source=github&utm_medium=readme&utm_campaign=app-kit-template) · [Agent skills](https://github.com/taskade/skills) · [MCP server](https://github.com/taskade/mcp)
