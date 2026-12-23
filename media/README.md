# media/

`icon.svg` is the icon of the kit. `manifest.json` names it.

The JSON import holds no media, so `npm run import` does not send this folder. Add the files of your app in Taskade:

1. Open **Media** in the left sidebar, then the **Browse Computer** tab.
2. Open a folder, or make one with **New Folder**.
3. Click **Upload**.

Browse Computer shows the files of Media Files in folders, and Taskade EVE can read these files. Give each folder and each file a name that says what it holds, so Taskade EVE finds the right one:

| Use | Do not use |
|-----|------------|
| `Brand/logo-dark.svg` | `New Folder/final2.svg` |
| `Invoices/2026-11-acme.pdf` | `Uploads/scan.pdf` |

- A folder name cannot start with a dot.
- Taskade keeps a new folder only when it holds a file.

To move an app with its media, use a `.tsk` file. See [Export Apps as .tsk Files](https://www.taskade.com/learn/genesis/tsk-export) and [Media Files](https://www.taskade.com/learn/agents/media-tab).
