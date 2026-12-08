# agy-layout

[English](README.md) | 简体中文

为 [Antigravity](https://antigravity.google) 桌面端添加一个 IDE 风格工作区的扩展。
原生的 Agent 页面完全保持不变，agy-layout 在它旁边新增一个完整的 IDE 页面，并复用原有的对话面板作为 AI 侧栏。

> 非官方社区修改版。它会修改本机 Antigravity 安装目录下的 `resources/app.asar`。
> 安装前请阅读[工作原理](#工作原理)和[免责声明](#免责声明)。

## 功能

- **Agent / IDE 切换** —— 标题栏右上角的两态小开关。
- **文件浏览器** —— 活动栏 + 目录树，自动跟随 Agent 页面当前选中的项目
  （`~/.gemini/config/projects/*.json`），支持选择文件夹和刷新。
- **编辑器** —— 多标签编辑、行号、JS/TS、Python、Shell、JSON、CSS、HTML 语法高亮、
  未保存状态标记，以及 `Ctrl+S` 保存。
- **预览** —— Markdown、图片、视频、音频，由本地只读 HTTP 服务提供。
- **运行面板** —— Terminal / Output / Problems / Debug Console 标签页，
  可运行当前文件并实时输出 stdout/stderr。
- **可拖拽分栏** —— 文件树、AI 面板、底部面板的分隔条均可拖动，双击恢复默认值；
  宽度保存在 `localStorage` 中。
- **低侵入** —— IDE 模式之外不影响原版 Antigravity 界面，`uninstall.bat` 可还原 `app.asar`。

## 愿景

比起单独使用 Antigravity Agent 或 Antigravity IDE，我更希望两者合二为一：在同一个窗口里，
一边和 Agent 对话，一边像在 IDE 中那样浏览、编辑和运行代码，而不必来回切换两个应用。

受个人能力所限，我暂时无法把两个独立应用真正整合，只能在 Agent 页面里实现一个简易的
资源管理器与编辑器（也就是本项目）。它更像一个过渡方案，用来验证「Agent + IDE 同屏」
这条路是否真的好用。

如果你也认同这个方向，欢迎一起完善：补齐 IDE 能力、优化交互，或者真正把两个应用结合起来。
Issue、Pull Request 和建议都非常欢迎。

## 环境要求

| 项目 | 说明 |
| --- | --- |
| Windows 10 / 11 | 安装脚本基于 PowerShell。 |
| Antigravity 桌面端 | 已在 **2.38.0** 测试。默认路径：`%LOCALAPPDATA%\Programs\antigravity`。 |
| [Node.js](https://nodejs.org) 18+ | 仅安装时需要，用于打补丁；运行时不依赖。 |

如果 Antigravity 安装在其它位置，通过 `AGY_APP_PATH` 环境变量指定（见下文）。

## 安装

### 使用发布包（推荐）

发布用的 zip 是自包含的，已内置 `node_modules`，无需执行 `npm install`。

1. 完全退出 Antigravity。
2. 解压发布包，使文件夹最终位于：

   ```
   %LOCALAPPDATA%\Programs\antigravity\agy-layout
   ```

3. 运行 `install.bat`，等待出现 `Install complete.`。
4. 启动 Antigravity，使用右上角的 **Agent / IDE** 开关。

### 从源码安装

```bat
git clone https://github.com/<your-name>/agy-layout.git
cd agy-layout
npm install
install.bat
```

### 自定义 Antigravity 路径

```bat
set AGY_APP_PATH=D:\Apps\antigravity
install.bat
```

脚本会把自身复制到 `%AGY_APP_PATH%\agy-layout`，并对该安装目录打补丁。

## 使用

- 点击右上角的 **IDE** 进入 IDE 模式，点击 **Agent** 返回。
- 文件树显示 Agent 页面当前所选项目包含的文件夹。
- 点击文件即可编辑；Markdown 文件可在 **编辑** / **预览** 之间切换。
- 点击 **Run** 在底部面板运行当前文件，**Stop** 终止进程。
- 拖动面板之间的分隔条可调整大小，双击恢复默认。

详细操作说明见 [使用文档](docs/USAGE.zh-CN.md)。

## 维护

| 脚本 | 用途 |
| --- | --- |
| `install.bat` | 给 `app.asar` 打补丁并部署扩展。 |
| `repair.bat` | Antigravity 更新后重新应用补丁。 |
| `status.bat` | 输出 JSON 状态：应用版本、补丁是否存在、应用是否正在运行。 |
| `uninstall.bat` | 移除注入代码并恢复原始压缩包。 |

Antigravity 更新会替换 `resources/app.asar`，补丁随之消失，更新后运行 `repair.bat` 即可；
扩展自身的文件不会被更新影响。

Antigravity 运行时安装脚本会拒绝执行。请把它从托盘也彻底退出，而不只是关闭主窗口。

## 工作原理

`patch.js` 只对 `resources/app.asar` 做两处带标记保护的最小修改：

1. 在 `dist/preload.js` 末尾追加一段受保护的
   `require("<agy-layout>/bootstrap.js")`，用 `AGY_LAYOUT_START` / `AGY_LAYOUT_END` 注释包裹。
2. 在 `dist/utils.js` 的 `webPreferences` 中加入 `sandbox: false`，
   使 preload 脚本可以访问 Node.js API。

首次修改前会把原始压缩包复制到 `backup/app.asar.<version>.bak`，随后使用
[`@electron/asar`](https://github.com/electron/asar) 重新打包。

其余文件都不在压缩包内：

```
agy-layout/
├─ patch.js        # 安装 / 修复 / 卸载 / 状态 CLI
├─ bootstrap.js    # 注入到 Agent 页面的 preload 脚本
├─ ide.css         # IDE 覆盖层样式
├─ ide.js          # IDE 覆盖层逻辑（文件树、编辑器、预览、运行面板）
├─ *.bat / *.ps1   # Windows 入口脚本
└─ package.json
```

运行时 `bootstrap.js` 仅在本地 Agent 页面（`https://127.0.0.1`）生效，
向页面暴露一组精简的文件系统 / 进程桥接接口，并注入 IDE 覆盖层；其它窗口不受影响。

## 故障排查

| 现象 | 处理方式 |
| --- | --- |
| 提示 `Antigravity is running` | 完全退出 Antigravity（含托盘图标）后重试。 |
| 提示 `node.exe not found` | 安装 Node.js 18+，并确保 `node` 在 `PATH` 中。 |
| 更新后 IDE 开关消失 | 运行 `repair.bat`。 |
| 想从头开始 | 运行 `uninstall.bat`，删除 `agy-layout` 文件夹后重新安装。 |
| 查看安装日志 | 脚本同目录下会生成 `install-log.txt`、`uninstall-log.txt`、`repair-log.txt`。 |

## 免责声明

本项目与 Antigravity 官方无关，也未获其认可。它会修改你机器上的应用文件。
脚本会自动创建备份，但仍请自行承担风险；若备份不可用且出现异常，可重新安装 Antigravity。

## 许可证

MIT，详见 `package.json`。
