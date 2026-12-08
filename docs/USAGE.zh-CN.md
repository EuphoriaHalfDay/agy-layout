# 使用文档

[English](USAGE.md) | 简体中文

本指南介绍 agy-layout 的日常使用。安装原理与补丁机制请看 [README](../README.zh-CN.md)。

## 1. 准备工作

- Windows 10/11，Antigravity 安装在 `%LOCALAPPDATA%\Programs\antigravity`
  （装在别处可用 `AGY_APP_PATH` 指定）。
- 安装需要 Node.js 18+，并确保 `node` 在 `PATH` 中。
- 运行任何 `.bat` 脚本前，请**完全退出 Antigravity**，包括托盘图标。

## 2. 安装

1. 在 **Releases** 页面下载 `agy-layout-<版本>.zip`。
2. 解压到 `%LOCALAPPDATA%\Programs\antigravity\`，使文件位于
   `%LOCALAPPDATA%\Programs\antigravity\agy-layout\`。
3. 运行 `install.bat`，等待出现 `Install complete.`。
4. 启动 Antigravity。

## 3. 两种模式

| 模式 | 界面 |
| --- | --- |
| **Agent** | 原版 Antigravity 页面，完全不变。 |
| **IDE** | 文件树 + 编辑器 + 底部面板，原有的对话面板复用为 AI 侧栏。 |

用标题栏右上角的 **Agent / IDE** 开关切换。上次使用的模式会被记住，下次启动直接进入同一页面。

## 4. 界面概览

```
┌────────────────────────────────────────────────────────────────────┐
│  标题栏                                           [ Agent | IDE ]  │
├────┬────────────────┬───────────────────────────────┬──────────────┤
│    │ 文件树         │ 编辑器标签                    │              │
│ A  │                │ ┌───────────────────────────┐ │ AI 侧栏      │
│ c  │  src/          │ │ 代码 / Markdown 预览      │ │（原对话面板）│
│ t  │    app.js      │ └───────────────────────────┘ │              │
│    │                ├───────────────────────────────┤              │
│    │                │ 终端 / 输出 / 问题 / 调试     │              │
└────┴────────────────┴───────────────────────────────┴──────────────┘
```

## 5. 文件树

- 根目录是** Agent 页面当前选中的项目**（读取 `~/.gemini/config/projects/*.json`）。
  一个项目有多个文件夹时，只显示第一个。
- 在 Agent 页面切换项目后，文件树会自动跟随（每 1.5 秒检查一次），也可以点刷新按钮。
- 文件夹排在前面，按名称自然排序；`.git` 不显示。
- 在 IDE 之外新增或删除的文件，刷新后才会出现。

## 6. 编辑器

- 点击文件即打开，一个文件一个标签；标签上的小圆点表示有未保存修改。
- **Ctrl+S** 保存当前标签。
- 支持 JavaScript/TypeScript、Python、Shell/PowerShell、JSON、CSS、HTML 语法高亮。
- 超过 5 MB 的文本文件不会加载（提示 “File exceeds 5 MB and is not loaded”）。
- 状态栏显示路径、语言、文件大小和当前行/列。

## 7. 预览

| 类型 | 行为 |
| --- | --- |
| Markdown | 工具栏在 **编辑 / 预览** 间切换；图片和链接按文件相对路径解析。 |
| 图片 / 视频 / 音频 | 直接内嵌显示；超过 40 MB 的文件跳过。 |
| HTML | 在 Antigravity 内置浏览器覆盖层中打开（需要该版本提供浏览器桥接）。 |
| 其它 | 提示 “Preview is not supported for this file type.” |

## 8. 运行面板

点击编辑器工具栏的 **Run**：会先保存未提交的修改，再在文件所在目录执行。**Stop** 终止进程。

| 扩展名 | 执行命令 |
| --- | --- |
| `.js` / `.mjs` / `.cjs` | `node <file>` |
| `.py` | `python <file>` |
| `.bat` / `.cmd` | `cmd /c call <file>` |
| `.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File <file>` |
| `.sh` / `.bash` | `bash <file>` |

其它类型会提示 “This file type cannot be run directly”。

底部面板有四个标签：

- **Terminal** —— 当前运行的实时 stdout/stderr，下方输入行可向进程写入 stdin。
- **Output** —— 所有运行记录及退出码。
- **Problems** —— 运行失败及错误信息。
- **Debug Console** —— 占位，暂未实现调试功能。

**Clear** 清空当前标签。

## 9. 分栏

- 拖动文件树与编辑器之间、编辑器与 AI 侧栏之间的分隔条可调整宽度。
- 双击分隔条恢复默认宽度。
- 拖动底部面板上沿调整高度，双击恢复默认。
- 宽度和高度保存在 `localStorage`，下次启动自动恢复。

## 10. 维护

| 脚本 | 用途 |
| --- | --- |
| `status.bat` | 查看应用版本、补丁状态、Antigravity 是否在运行。 |
| `repair.bat` | Antigravity 更新后重新应用补丁。 |
| `uninstall.bat` | 移除注入代码并还原 `app.asar`。 |

## 11. 已知限制

- 没有调试器、Git 面板、多根工作区和扩展机制。
- 依赖 Antigravity 内部 DOM 与 preload，应用大版本更新可能导致覆盖层失效，需要适配。
- 仅支持 Windows。
- IDE 以 Antigravity 自身的权限直接读写文件。

## 12. 故障排查

| 现象 | 处理 |
| --- | --- |
| 提示 `Antigravity is running. Quit it completely` | 连同托盘图标一起退出 Antigravity 后重试。 |
| 提示 `node.exe not found` | 安装 Node.js 18+，确保 `node` 在 `PATH` 中。 |
| 更新后开关消失 | 运行 `repair.bat`。 |
| 文件树为空 | 在 Agent 页面选择一个已关联文件夹的项目，然后刷新。 |
| HTML 预览提示浏览器不可用 | 当前 Antigravity 版本未暴露内置浏览器桥接；Markdown 和媒体预览仍可用。 |
| 想从头开始 | 运行 `uninstall.bat`，删除 `agy-layout` 文件夹后重新安装。 |
