# Contributing to Hive CLI

Thanks for wanting to help! 🐝 Hive is a small, hackable Electron app, so it's easy to get started.

> 🇧🇷 Contribuições em português são muito bem-vindas: issues e PRs podem ser escritos em PT ou EN.

## Run it locally

```powershell
git clone https://github.com/arthurbarreto07/HiveCLI.git
cd HiveCLI
npm install
npm start
```

You need Node 18+, Git and [Claude Code](https://docs.claude.com/en/docs/claude-code) installed and logged in.

### Demo mode (no real sessions, fake data)

```powershell
npm run demo              # Portuguese UI
npm run demo -- --en      # English UI
npm run demo -- --gravar  # re-record the README GIF and screenshots
```

Use demo mode for every screenshot or GIF you add to a PR: **never commit screenshots with real project names, paths or conversations.**

## Where things live

| File | What it does |
|---|---|
| `main.js` | Electron main process: windows, PTYs, sessions, usage, notifications |
| `renderer.js` | The UI: sidebar, panes, cards, menus |
| `index.html` | Layout and all CSS |
| `temas.js` | Color themes (UI + 16-color terminal palette) |
| `i18n.js` | PT → EN translation of the UI |
| `embutir.js` | Embedding Claude Desktop (Win32) |
| `install.ps1` | The one-line installer |
| `demo/` | Demo mode and README image generation |

## Good first contributions

- **A new theme:** add an entry to `window.TEMAS` in `temas.js` (copy an existing one).
- **Translations:** add missing strings to the map in `i18n.js`.
- Look for issues labeled [`good first issue`](https://github.com/arthurbarreto07/HiveCLI/labels/good%20first%20issue).

## Pull requests

1. Fork and create a branch (`feat/my-thing` or `fix/my-bug`).
2. Keep the PR focused on one change and describe how you tested it.
3. If it changes the UI, attach a screenshot or GIF from demo mode.
4. UI text is written in Portuguese in the code and translated in `i18n.js`. Add the English version there too.

## Reporting bugs

Open an issue with your Windows version, Node version, `claude --version` and the steps to reproduce. Please don't paste tokens, credentials or private paths.
