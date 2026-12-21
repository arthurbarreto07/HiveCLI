<div align="center">

<img src="docs/banner.svg" alt="Hive CLI — the command center for Claude Code" width="100%"/>

<p><b>English</b> · <a href="README.pt-BR.md">Português</a></p>

[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-0d0f14?style=for-the-badge&logo=windows&logoColor=ff7a45)](#-install-in-5-minutes)
[![Electron](https://img.shields.io/badge/Electron-33-0d0f14?style=for-the-badge&logo=electron&logoColor=9feaf9)](https://www.electronjs.org/)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-ready-0d0f14?style=for-the-badge&logo=anthropic&logoColor=ff7a45)](https://docs.claude.com/en/docs/claude-code)
[![License: MIT](https://img.shields.io/badge/license-MIT-0d0f14?style=for-the-badge&color=ff7a45)](LICENSE)
[![Stars](https://img.shields.io/github/stars/arthurbarreto07/HiveCLI?style=for-the-badge&logo=github&color=0d0f14&labelColor=0d0f14)](https://github.com/arthurbarreto07/HiveCLI/stargazers)

**Run four Claude Code agents side by side. See which one is working, which one finished, and which one is waiting on you — at a glance.**

[Install](#-install-in-5-minutes) · [Features](#-features) · [How it works](#-how-it-works) · [Demo mode](#-demo-mode) · [FAQ](#-troubleshooting)

<br/>

<img src="docs/demo-en.gif" alt="Hive CLI running four Claude Code sessions in a 2×2 grid, statuses changing live in the sidebar" width="100%"/>

<br/><br/>

**One line in PowerShell, about a minute later it's ready:**

<img src="docs/instalador.gif" alt="The one-line installer: checks Node.js, Git and Claude Code, downloads Hive CLI and installs it" width="88%"/>

</div>

---

## ✨ Why Hive CLI?

Claude Code is at its best when you give it several tasks at once. Your terminal is not built for that: tabs hide which agent is still working, finished answers get lost, and you only find out you hit your usage limit when it is too late.

**Hive CLI is a desktop terminal made just for Claude Code.** It wraps the real `claude` CLI (nothing is re-implemented or proxied) and adds the cockpit around it.

## 🚀 Features

<table>
<tr>
<td width="50%" valign="top">

### ⊞ Split view, up to 4 panes
1, 2, 3 or 4 sessions on screen, each one a real Claude Code terminal (xterm.js + ConPTY). New sessions open exactly in the pane you selected.

### ● Live status for every session
Every card shows what the agent is doing, read straight from Claude Code's own session registry:

| | |
|---|---|
| 🟡 **Working** | the agent is running |
| 🟢 **Done** | finished its answer |
| 🟠 **Waiting** | needs your permission |
| 🔴 **Idle** | stopped, doing nothing |

### 🔔 Notifications that don't spam
A native Windows notification fires **once per final answer** — it checks the transcript, so long tool calls never trigger false alarms. Click it to jump to that session.

### ◔ Usage ring
Your 5-hour and weekly plan limits as a small ring in the sidebar, with a popover just like claude.ai. Fed by Claude Code's status line data, so it costs zero extra requests.

</td>
<td width="50%" valign="top">

### ▣ Projects
Group sessions into projects with your own icon (any image), drag to reorder, collapse and expand.

### 🏷️ Automatic titles
No more ten tabs called "claude". Sessions get Claude's own title, or a short one written by Haiku from your first messages.

### ♻️ Workspace restore
Close Hive CLI, open it again, and choose to bring back every session exactly where it was.

### 🕘 History that you can search
Search and resume any past conversation, fork one that is running elsewhere, rename it, or move it to the Recycle Bin.

### 🖥️ Claude Desktop inside
Dock the real Claude Desktop app into a pane, with its tools, files and extensions intact.

### ◉ Remote Control, from any PC
Start sessions with Remote Control and chat with the ones running on your other computers right inside Hive, no Claude Desktop needed. Codex CLI works too.

### 🎨 Themes
Hive, Dracula, Dark, One Dark, Tokyo Night, Catppuccin, Nord, Gruvbox, GitHub Dark and Solarized. Hover to preview, click to apply: the whole UI and every open terminal switch instantly.

### 👋 First run
A welcome screen lets you pick English or Português, then a 6-step tour shows where everything is. Replay it anytime from the 🎨 menu.

### 🌐 English & Português
Switch the language anytime from the 🎨 menu: the interface and Claude's answers follow it.

</td>
</tr>
</table>

## 📸 Screenshots

<img src="docs/destaque-sessoes-en.png" alt="Run up to 4 sessions at the same time"/>

<table>
<tr>
<td width="50%"><img src="docs/destaque-status-en.png" alt="Know instantly which one finished"/></td>
<td width="50%"><img src="docs/destaque-uso-en.png" alt="Your plan limits always in sight"/></td>
</tr>
</table>

<img src="docs/temas.png" alt="Themes: Dracula, Tokyo Night, Nord, Gruvbox"/>

<table>
<tr>
<td width="50%"><img src="docs/boas-vindas.png" alt="Welcome screen with the language picker"/></td>
<td width="50%"><img src="docs/tutorial-en.png" alt="The first-run tour"/></td>
</tr>
<tr>
<td align="center"><sub>Welcome screen: pick your language</sub></td>
<td align="center"><sub>A quick tour on the first run</sub></td>
</tr>
</table>

<img src="docs/tela-en.png" alt="Four sessions in a 2×2 grid"/>
<p align="center"><sub>Four agents, four statuses: working, finished, finished, waiting for permission.</sub></p>

<table>
<tr>
<td width="50%"><img src="docs/tela-projetos-en.png" alt="Projects with custom icons"/></td>
<td width="50%"><img src="docs/tela-uso-en.png" alt="Usage popover"/></td>
</tr>
<tr>
<td align="center"><sub>Projects with custom icons</sub></td>
<td align="center"><sub>Plan usage, 5h and weekly</sub></td>
</tr>
</table>

## 📦 Install in 5 minutes

> **You need:** Windows 10 or 11 and a Claude plan (Pro, Max, Team or Enterprise) or an Anthropic API key.

### ⚡ One line

Open **PowerShell** (press <kbd>Win</kbd>, type `powershell`, press <kbd>Enter</kbd>) and paste:

```powershell
irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/install.ps1 | iex
```

It installs whatever is missing (Node.js, Git, Claude Code), downloads Hive CLI to `~\HiveCLI`, sets everything up and creates the **Hive CLI** shortcut. Run it again anytime to update.

### 🛠️ Or step by step

Prefer to see every step? Follow along below. Each step tells you how to check it worked.

#### Step 1 · Install the tools (skip what you already have)

| Tool | Check if you have it | If you don't, run |
|---|---|---|
| **Node.js 20+** | `node -v` | `winget install OpenJS.NodeJS.LTS` |
| **Git** | `git --version` | `winget install Git.Git` |
| **Claude Code** | `claude --version` | `irm https://claude.ai/install.ps1 \| iex` |

> 💡 After installing something, **close PowerShell and open it again** so Windows finds the new command.

Then log in to Claude Code once (it opens your browser):

```powershell
claude
```

When it shows the Claude prompt, you're logged in. Type `/exit` to leave.

#### Step 2 · Download Hive CLI

```powershell
cd $HOME
git clone https://github.com/arthurbarreto07/HiveCLI.git
cd HiveCLI
```

<sub>No Git? Click the green <b>Code</b> button on this page → <b>Download ZIP</b>, unzip it, and open PowerShell inside the folder.</sub>

#### Step 3 · Install

```powershell
npm install
```

Takes about a minute (it downloads Electron). Some yellow `warn` lines are normal.

#### Step 4 · Create the desktop shortcut

```powershell
npm run atalho
```

A **Hive CLI** icon appears on your Desktop and in the Start menu.

#### Step 5 · Open it 🎉

Double-click **Hive CLI**. Press <kbd>Ctrl</kbd>+<kbd>T</kbd> for a new session and use the layout buttons at the top to split the screen.

<sub>Prefer the terminal? `npm start` inside the folder does the same thing.</sub>

### Updating

Run the same one-liner again. It updates Hive and keeps your settings:

```powershell
irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/install.ps1 | iex
```

### Uninstalling

```powershell
irm https://raw.githubusercontent.com/arthurbarreto07/HiveCLI/main/uninstall.ps1 | iex
```

Removes the Hive folder and its shortcuts, and asks before deleting your Hive data (projects, session names, preferences). Node.js, Git, Claude Code and your Claude conversations are never touched.

## ⌨️ Keyboard

| Keys | Action |
|---|---|
| <kbd>Ctrl</kbd>+<kbd>T</kbd> | New session |
| <kbd>Ctrl</kbd>+<kbd>A</kbd> | Select the whole conversation |
| <kbd>Ctrl</kbd>+<kbd>C</kbd> / <kbd>Ctrl</kbd>+<kbd>V</kbd> | Copy (with a selection) / paste |
| Right-click a card | Rename, move to project, close, delete |
| Right-click **Nova sessão** | Codex, Remote Control, Claude Desktop, new project |

## ⚙️ Configuration

Defaults live in [`config.json`](config.json). Put your own overrides in a `config.local.json` next to it (it is git-ignored, so updates never overwrite it):

```json
{
  "pastaInicial": "C:\\Users\\you\\dev",
  "argumentos": ["--permission-mode", "auto"],
  "idiomaApp": "en",
  "corDestaque": "#ff7a45"
}
```

| Key | What it does |
|---|---|
| `pastaInicial` | Folder new sessions start in |
| `argumentos` | Extra flags passed to `claude` |
| `idiomaApp` | Interface language: `auto` (follows Windows), `en` or `pt` |
| `idioma` | Language Claude answers in (`auto` follows the interface) |
| `visual` | Default theme (`hive`, `dracula`, `escuro`, `onedark`, `tokyonight`, `catppuccin`, `nord`, `gruvbox`, `github`, `solarized`). The 🎨 button overrides it |
| `corDestaque` | Accent color of the whole UI |
| `tema` | Terminal color palette |
| `fonte`, `tamanhoFonte` | Terminal font |

## 🧠 How it works

```mermaid
flowchart LR
    subgraph HIVE["Hive CLI (Electron)"]
        UI["Renderer<br/>xterm.js panes · sidebar"]
        MAIN["Main process"]
    end
    UI <-->|IPC| MAIN
    MAIN -->|node-pty / ConPTY| C1["claude"]
    MAIN -->|node-pty / ConPTY| C2["claude"]
    MAIN -->|node-pty / ConPTY| C3["claude"]
    C1 & C2 & C3 -->|writes| REG[("~/.claude/sessions<br/>live status")]
    C1 & C2 & C3 -->|writes| HIST[("~/.claude/projects<br/>transcripts")]
    C1 & C2 & C3 -->|status line| USE[("usage limits")]
    REG & HIST & USE -->|read| MAIN
    MAIN -->|Win32 via koffi| DESK["Claude Desktop window"]
```

- **No proxy, no API keys.** Hive CLI spawns the official `claude` binary in a pseudo-terminal. Your login, settings, MCP servers and hooks all keep working.
- **Status** comes from the registry Claude Code keeps in `~/.claude/sessions`; **"finished"** is confirmed by reading the last answer in the transcript.
- **Usage** comes from a tiny status line script ([`statusline.js`](statusline.js)) that Claude Code calls after each answer.
- **Claude Desktop** is docked with a few Win32 calls ([`embutir.js`](embutir.js)) and handed back intact when Hive CLI closes.

```
HiveCLI/
├── main.js          # sessions, PTYs, history, titles, usage, notifications
├── renderer.js      # panes, sidebar, projects, cards
├── preload.js       # safe bridge between the two
├── embutir.js       # docks the Claude Desktop window (Win32)
├── statusline.js    # status line that records plan usage
├── index.html       # layout and styles
├── scripts/         # npm run atalho (desktop shortcut)
└── demo/            # demo mode used for the screenshots above
```

## 🎬 Demo mode

Every screenshot and the GIF above come from a built-in demo with fake data, so you can try the UI without touching your real conversations:

```powershell
npm run demo              # open Hive CLI with sample sessions and projects
npm run demo -- --gravar  # re-record docs/*.png and docs/demo.gif (needs ffmpeg)
npm run demo -- --gravar --en   # same, with the English interface (*-en.png)
node_modules\electron\dist\electron.exe demo\gravar-instalador.js   # re-record docs/instalador.gif
```

The demo agent ([`demo/agente-demo.js`](demo/agente-demo.js)) plays a script instead of calling any AI.

## 🩺 Troubleshooting

<details>
<summary><b><code>node</code>, <code>npm</code>, <code>git</code> or <code>claude</code> "is not recognized"</b></summary>

Close PowerShell and open a new one after installing. If it still fails, restart Windows once so the PATH is refreshed.
</details>

<details>
<summary><b>Hive CLI opens but the terminal says "Not logged in"</b></summary>

Run `claude` once in PowerShell and finish the login in your browser, then open a new session in Hive CLI.
</details>

<details>
<summary><b><code>winget</code> is not recognized</b></summary>

Install **App Installer** from the Microsoft Store, or download Node.js from [nodejs.org](https://nodejs.org/) and Git from [git-scm.com](https://git-scm.com/).
</details>

<details>
<summary><b>The usage ring says "Uso indisponível"</b></summary>

It fills in after the first answer Claude gives in any Hive CLI session.
</details>

## 🗺️ Roadmap

- [ ] One-click `.exe` installer in Releases
- [x] English UI
- [ ] macOS and Linux support
- [ ] Session cost and token charts
- [ ] Broadcast one prompt to several panes

## 🤝 Contributing

Issues and pull requests are welcome! Start with the [contributing guide](CONTRIBUTING.md) and the [`good first issue`](https://github.com/arthurbarreto07/HiveCLI/labels/good%20first%20issue) list, or say hi in [Discussions](https://github.com/arthurbarreto07/HiveCLI/discussions). If Hive CLI makes your day with Claude Code better, **a ⭐ helps a lot** — it's how other people find the project.

<div align="center">

[![Star History Chart](https://api.star-history.com/svg?repos=arthurbarreto07/HiveCLI&type=Date&theme=dark)](https://star-history.com/#arthurbarreto07/HiveCLI&Date)

<br/>

<sub>Made in Brazil with ☕ and Claude Code · <a href="LICENSE">MIT License</a></sub>

</div>
