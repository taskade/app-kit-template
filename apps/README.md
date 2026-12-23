# apps/

The app UI of the kit. The format is `FileSystemTree`: one JSON file that holds the source files of the app.

- A file is `{ "file": { "contents": "..." } }`.
- A directory is `{ "directory": { ... } }`.

`hello-world.json` holds `src/App.tsx`, `src/main.tsx` and `src/index.css`. The app uses React and Tailwind.

`npm run validate` checks each file against the format.

- The format: [Bundles & App Kits](https://www.taskade.com/docs/guides/bundles#the-spacebundledata-schema)
- Apps in Taskade: [How Taskade Genesis Works](https://docs.taskade.com/taskade-genesis/genesis/how-genesis-works)
