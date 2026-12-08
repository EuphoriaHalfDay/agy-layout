# Usage guide

English | [简体中文](USAGE.zh-CN.md)

A practical walkthrough of agy-layout. For installation background and how the patch works, see the
[README](../README.md).

## 1. Before you start

- Windows 10/11, Antigravity installed at `%LOCALAPPDATA%\Programs\antigravity` (or point
  `AGY_APP_PATH` at it).
- Node.js 18+ on `PATH` for the installer.
- Quit Antigravity completely — including the tray icon — before running any `.bat` script.

## 2. Install

1. Download `agy-layout-<version>.zip` from **Releases**.
2. Extract it into `%LOCALAPPDATA%\Programs\antigravity\`, so the files end up in
   `%LOCALAPPDATA%\Programs\antigravity\agy-layout\`.
3. Run `install.bat` and wait for `Install complete.`
4. Start Antigravity.

## 3. The two modes

| Mode | What you see |
| --- | --- |
| **Agent** | The original Antigravity page, unchanged. |
| **IDE** | Explorer + editor + bottom panel, with your Agent conversation reused as the AI side panel. |

Use the **Agent / IDE** toggle in the top-right corner of the title bar. The last mode is
remembered, so the next launch opens the same page.

## 4. Interface overview

```
┌────────────────────────────────────────────────────────────────────┐
│  title bar                                        [ Agent | IDE ]  │
├────┬────────────────┬───────────────────────────────┬──────────────┤
│    │ Explorer       │ Editor tabs                   │              │
│ A  │                │ ┌───────────────────────────┐ │ AI panel     │
│ c  │  src/          │ │ code / Markdown preview   │ │ (existing    │
│ t  │    app.js      │ └───────────────────────────┘ │  conversation│
│    │                ├───────────────────────────────┤  pane)       │
│    │                │ Terminal / Output / Problems  │              │
└────┴────────────────┴───────────────────────────────┴──────────────┘
```

## 5. Explorer

- The root is **the project currently selected on the Agent page**
  (`~/.gemini/config/projects/*.json`). If a project has several folders, only the first is shown.
- Change the project on the Agent page and the explorer follows automatically (checked every
  1.5 s), or press the refresh button.
- Folders are listed first, sorted naturally; `.git` is hidden.
- Files created or deleted outside the IDE appear after a refresh.

## 6. Editor

- Opens on click, one tab per file; a dot on the tab means unsaved changes.
- Press **Ctrl+S** (or **Cmd+S**) to save the active tab.
- Syntax highlighting for JavaScript/TypeScript, Python, shell/PowerShell, JSON, CSS and HTML.
- Text files larger than 5 MB are not loaded ("File exceeds 5 MB and is not loaded").
- The status bar shows the path, language, size and the current line/column.

## 7. Preview

| Type | Behaviour |
| --- | --- |
| Markdown | Switch between **Edit** and **Preview** in the toolbar; images and links resolve relative to the file. |
| Images / video / audio | Rendered inline; files over 40 MB are skipped. |
| HTML | Opens in Antigravity's built-in browser overlay when that bridge is available. |
| Other | "Preview is not supported for this file type." |

## 8. Run panel

Click **Run** in the editor toolbar; unsaved edits are saved first, then the file is executed in
its own folder. **Stop** terminates the process.

| Extension | Command |
| --- | --- |
| `.js`, `.mjs`, `.cjs` | `node <file>` |
| `.py` | `python <file>` |
| `.bat`, `.cmd` | `cmd /c call <file>` |
| `.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File <file>` |
| `.sh`, `.bash` | `bash <file>` |

Any other file type shows "This file type cannot be run directly".

The bottom panel has four tabs:

- **Terminal** — the live stdout/stderr of the current run, plus an input line for stdin.
- **Output** — a running log of runs and their exit codes.
- **Problems** — failed runs and their error text.
- **Debug Console** — placeholder; debugging is not implemented.

**Clear** empties the active tab.

## 9. Panes

- Drag the divider between explorer and editor, or between editor and AI panel, to resize.
- Double-click a divider to reset that width.
- Drag the top edge of the bottom panel to change its height; double-click to reset.
- Widths and heights are stored in `localStorage` and restored on the next launch.

## 10. Maintenance

| Script | Purpose |
| --- | --- |
| `status.bat` | Print the app version, patch state and whether Antigravity is running. |
| `repair.bat` | Re-apply the patch after an Antigravity update. |
| `uninstall.bat` | Remove the injected code and restore `app.asar`. |

## 11. Limitations

- No debugger, Git panel, multi-root workspace or extension support.
- Relies on Antigravity's internal DOM and preload; a major app update can break the overlay until
  the plugin is adjusted.
- Windows only.
- The IDE reads and writes files directly, with the same permissions as Antigravity itself.

## 12. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Antigravity is running. Quit it completely` | Exit Antigravity including the tray icon, then retry. |
| `node.exe not found` | Install Node.js 18+ and make sure `node` is on `PATH`. |
| The toggle disappeared after an update | Run `repair.bat`. |
| Explorer is empty | Select a project with a linked folder on the Agent page, then refresh. |
| HTML preview says the browser is unavailable | The built-in browser bridge is not exposed in this Antigravity version; Markdown and media previews still work. |
| Start over | Run `uninstall.bat`, delete the `agy-layout` folder, install again. |
