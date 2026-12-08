# agy-layout

English | [简体中文](README.zh-CN.md)

An IDE-style workspace overlay for the [Antigravity](https://antigravity.google) desktop app.
The original Agent page stays exactly as it is — agy-layout adds a second, full IDE page next to it
and reuses the existing conversation pane as the AI side panel.

> Unofficial community mod. It patches `resources/app.asar` in your local Antigravity installation.
> Read [How it works](#how-it-works) and [Disclaimer](#disclaimer) before installing.

## Features

- **Agent / IDE switch** — a small two-state toggle in the top-right corner of the title bar.
- **File explorer** — activity bar + tree view that follows the currently active Agent project
  (`~/.gemini/config/projects/*.json`), with folder picker and refresh.
- **Editor** — multi-tab editing, line numbers, syntax highlighting for JS/TS, Python, shell,
  JSON, CSS and HTML, dirty-state markers and save with `Ctrl+S`.
- **Previews** — Markdown, images, video and audio, served by a local read-only HTTP server.
- **Run panel** — Terminal / Output / Problems / Debug Console tabs for running the current file
  and streaming its stdout/stderr.
- **Resizable panes** — explorer, AI panel and bottom panel can be dragged; double-click a divider
  to reset it. Widths are remembered in `localStorage`.
- **Non-invasive** — the original Antigravity UI is untouched outside IDE mode, and
  `uninstall.bat` restores `app.asar`.

## Vision

I prefer using Antigravity Agent and Antigravity IDE *together* rather than either one alone:
chat with the agent while browsing, editing and running code in the same window, without switching
between two apps.

I don't have the capacity to merge the two applications properly, so this project is a
lightweight stopgap — a simple explorer and editor embedded in the Agent page, built to test
whether an "Agent + IDE on one screen" workflow is actually convenient.

If you share this idea, contributions are very welcome: richer IDE features, better UX, or a real
integration of the two apps. Issues, pull requests and suggestions are all appreciated.

## Requirements

| Item | Notes |
| --- | --- |
| Windows 10 / 11 | Installer scripts are PowerShell-based. |
| Antigravity desktop | Tested with **2.38.0**. Default path: `%LOCALAPPDATA%\Programs\antigravity`. |
| [Node.js](https://nodejs.org) 18+ | Only needed by the installer to patch `app.asar`, not at runtime. |

If Antigravity is installed elsewhere, point the installer at it with the `AGY_APP_PATH`
environment variable (see below).

## Installation

### From a release archive (recommended)

The release zip is self-contained — `node_modules` is bundled, so no `npm install` is required.

1. Quit Antigravity completely.
2. Extract the archive so the folder ends up here:

   ```
   %LOCALAPPDATA%\Programs\antigravity\agy-layout
   ```

3. Run `install.bat` and wait for `Install complete.`
4. Start Antigravity and use the **Agent / IDE** switch in the top-right corner.

### From source

```bat
git clone https://github.com/<your-name>/agy-layout.git
cd agy-layout
npm install
install.bat
```

### Custom Antigravity location

```bat
set AGY_APP_PATH=D:\Apps\antigravity
install.bat
```

The script copies itself into `%AGY_APP_PATH%\agy-layout` and patches the installation there.

## Usage

- Click **IDE** in the top-right toggle to enter IDE mode; click **Agent** to go back.
- The explorer shows the folders of the project currently selected on the Agent page.
- Open a file to edit it; Markdown files can switch between **Edit** and **Preview**.
- Press **Run** to execute the current file in the bottom panel; **Stop** terminates it.
- Drag the dividers between panes to resize, double-click to reset.

See the full [usage guide](docs/USAGE.md) for a detailed walkthrough.

## Maintenance

| Script | Purpose |
| --- | --- |
| `install.bat` | Patch `app.asar` and deploy the plugin. |
| `repair.bat` | Re-apply the patch after an Antigravity update. |
| `status.bat` | Print JSON status: app version, whether the patch is present, whether the app is running. |
| `uninstall.bat` | Remove the injected code and restore the original archive. |

Antigravity updates replace `resources/app.asar` and therefore remove the patch — run
`repair.bat` afterwards. The plugin files themselves are not touched by updates.

The installer refuses to run while Antigravity is open. Quit it from the tray as well, not only
the main window.

## How it works

`patch.js` performs two minimal, marker-guarded edits inside `resources/app.asar`:

1. Appends a guarded `require("<agy-layout>/bootstrap.js")` block to `dist/preload.js`,
   wrapped in `AGY_LAYOUT_START` / `AGY_LAYOUT_END` comments.
2. Adds `sandbox: false` to the `webPreferences` in `dist/utils.js` so the preload script can
   access Node.js APIs.

Before the first change the original archive is copied to
`backup/app.asar.<version>.bak`. The archive is then repacked with
[`@electron/asar`](https://github.com/electron/asar).

Everything else lives outside the archive:

```
agy-layout/
├─ patch.js        # installer / repair / uninstall / status CLI
├─ bootstrap.js    # preload script injected into the Agent page
├─ ide.css         # IDE overlay styles
├─ ide.js          # IDE overlay logic (explorer, editor, preview, run panel)
├─ *.bat / *.ps1   # Windows entry points
└─ package.json
```

At runtime `bootstrap.js` activates only on the local Agent page (`https://127.0.0.1`),
exposes a small file-system / process bridge to the page, and injects the IDE overlay.
Windows unrelated to the Agent page are not affected.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Antigravity is running` | Quit Antigravity completely (including the tray icon), then retry. |
| `node.exe not found` | Install Node.js 18+ and make sure `node` is on `PATH`. |
| IDE switch disappeared after an update | Run `repair.bat`. |
| Want to start over | Run `uninstall.bat`, delete the `agy-layout` folder, then install again. |
| Installation log | `install-log.txt`, `uninstall-log.txt` and `repair-log.txt` are written next to the scripts. |

## Disclaimer

This project is not affiliated with or endorsed by Antigravity. It modifies application files on
your machine. A backup is created automatically, but use it at your own risk — reinstall
Antigravity if a backup is unavailable and something breaks.

## License

MIT. See `package.json` for details.
