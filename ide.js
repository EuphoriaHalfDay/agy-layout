/*
 * Antigravity Agent Layout - IDE overlay
 * Adds a top-right Agent/IDE switch and a full IDE workspace:
 * activity bar | explorer | editor | existing conversation as AI panel.
 */
(() => {
  'use strict';
  if (window.__agyIdeLoaded) return;
  window.__agyIdeLoaded = true;

  const SVGNS = 'http://www.w3.org/2000/svg';
  const LS_MODE = 'agy-ide-mode';
  const LS_SIDEBAR_WIDTH = 'agy-ide-sidebar-width';
  const LS_AI_WIDTH = 'agy-ide-ai-width';
  const LS_OUTPUT_HEIGHT = 'agy-ide-output-height';
  const MIN_OUTPUT_HEIGHT = 80;
  const MIN_SIDEBAR_WIDTH = 170;
  const MIN_AI_WIDTH = 280;
  const MIN_EDITOR_WIDTH = 420;
  const ACTIVITY_WIDTH = 48;
  const PREVIEW_TAB_KEY = 'agy-ide-preview';
  const PREVIEW_PARTITION = 'persist:hub-browser-agyide';
  const MAX_TEXT_SIZE = 5 * 1024 * 1024;
  const MAX_MEDIA_SIZE = 40 * 1024 * 1024;

  const TEXT_EXT = new Set([
    'txt', 'log', 'md', 'markdown', 'mdx', 'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx',
    'json', 'jsonc', 'css', 'scss', 'sass', 'less', 'html', 'htm', 'xml', 'svg',
    'py', 'sh', 'bash', 'zsh', 'bat', 'cmd', 'ps1', 'yml', 'yaml', 'toml', 'ini',
    'cfg', 'conf', 'env', 'gitignore', 'gitattributes', 'editorconfig', 'java',
    'c', 'h', 'cpp', 'hpp', 'cc', 'cs', 'go', 'rs', 'php', 'rb', 'sql', 'vue',
    'svelte', 'astro', 'lua', 'dart', 'kt', 'kts', 'swift', 'r', 'pl', 'gradle',
    'properties', 'lock', 'csv', 'tsv', 'diff', 'patch', 'dockerfile'
  ]);
  const IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'avif']);
  const VIDEO_EXT = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv', 'mkv']);
  const AUDIO_EXT = new Set(['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac']);

  /* ---------------- i18n ---------------- */

  const I18N = {
    en: {
      modeGroup: 'Switch between Agent and IDE',
      agentPage: 'Agent page',
      idePage: 'IDE page',
      explorer: 'Explorer',
      refreshWorkspace: 'Refresh Agent workspace',
      refresh: 'Refresh',

      noWorkspace: 'No workspace',
      emptyWorkspace: 'No workspace linked yet.\nSelect a project in Agent and the IDE will show its files automatically.',
      emptyFolder: 'Empty folder',
      readDirFailed: 'Failed to read directory: ',
      noHost: 'File system is not available in this environment',
      fileTooLarge: 'File exceeds 5 MB and is not loaded.',
      mediaTooLarge: 'File exceeds 40 MB and is not previewed.',
      unsupportedPreview: 'Preview is not supported for this file type.',
      readFailed: 'Failed to read: ',
      saved: 'Saved {name}',
      saveFailed: 'Save failed: ',
      edit: 'Edit',
      preview: 'Preview',
      save: 'Save',
      close: 'Close',
      ready: 'Ready',
      lineCol: 'Ln {line}, Col {col}',
      welcomeTitle: 'Antigravity IDE',
      welcomeSub: 'The IDE follows the active Agent project. Browse and edit code, preview Markdown, images and video.',
      loading: 'Loading…',
      run: 'Run',
      stop: 'Stop',
      clearOutput: 'Clear',
      output: 'Output',
      running: 'Running…',
      exitOk: 'Done (exit code 0)',
      exitCode: 'Exited (code {code})',
      runStopped: 'Stopped',
      runInputHint: 'Type and press Enter to send',
      cannotRun: 'This file type cannot be run directly',
      runFailed: 'Failed to run: ',
      exitPreview: 'Exit preview',
      previewUnavailable: 'The built-in browser is unavailable',
      previewFailed: 'Preview failed: ',
      resizerSidebar: 'Drag to resize explorer, double-click to reset',
      resizerOutput: 'Drag to resize terminal, double-click to reset',
      settings: 'Settings',
      togglePanel: 'Toggle bottom panel',
      tabProblems: 'Problems',
      tabOutput: 'Output',
      tabDebug: 'Debug Console',
      tabTerminal: 'Terminal',
      noProblems: 'No problems detected.',
      debugHint: 'Debugging is not supported yet.',
      terminalHint: 'Run a file to see output here.',
      resizerAi: 'Drag to resize AI panel, double-click to reset',

      noProjectFolder: 'Agent project "{name}" has no folder'
    }
  };

  const lang = 'en';

  function t(key, vars) {
    const dict = I18N[lang] || I18N.en;
    let text = dict[key] != null ? dict[key] : I18N.en[key] != null ? I18N.en[key] : key;
    if (vars) {
      for (const k in vars) {
        text = text.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
      }
    }
    return text;
  }

  const state = {
    mode: 'agent',
    rootDir: null,
    rootPath: '',
    projectName: '',
    rootName: '',
    openTabs: [],
    activePath: null,
    selectedRow: null,
    treeRows: new Map(),
    assetCache: new Map(),
    message: '',
    messageIsError: false,
    outputOpen: false,
    panelTab: 'terminal',
    problems: [],
    runLabel: '',
    outputRunning: false,
    outputRunId: '',
    outputStopped: false,
    previewOpen: false,
    previewTabPath: ''
  };
  const ui = {};

  /* ---------------- DOM helpers ---------------- */

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  const ICONS = {
    explorer: ['M4 4h16v16H4z', 'M10 4v16'],
    folder: ['M3 6h6l2 2h10v10H3z'],
    folderOpen: ['M3 6h6l2 2h10v2H5l-2 8V6z', 'M3 18l2-8h16l-2 8z'],
    refresh: ['M20 12a8 8 0 1 1-2.3-5.7', 'M20 4v5h-5'],
    close: ['M6 6l12 12', 'M18 6L6 18'],
    chevron: ['M9 5l7 7-7 7'],
    file: ['M6 3h8l4 4v14H6z', 'M14 3v4h4'],
    agent: ['M4 5h16v10H4z', 'M8 19h8', 'M12 15v4'],
    save: ['M5 3h11l3 3v15H5z', 'M8 3v6h8V3', 'M8 14h8v7H8z'],
    eye: ['M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
    pencil: ['M4 20h4L20 8l-4-4L4 16z'],
    play: ['M8 5l11 7-11 7z'],
    stop: ['M7 7h10v10H7z'],
    settings: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'],
    panel: ['M4 5h16v14H4z', 'M8 10l3 3-3 3', 'M13 16h4'],
    problems: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 8v5', 'M12 16.5v.5'],
    debug: ['M8 8a4 4 0 0 1 8 0v7a4 4 0 0 1-8 0z', 'M4 11h4', 'M16 11h4', 'M4 17h4', 'M16 17h4', 'M9 5l-2-2', 'M15 5l2-2']
  };

  function icon(name, size) {
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size || 16));
    svg.setAttribute('height', String(size || 16));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const d of ICONS[name] || []) {
      const p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  function actionButton(title, iconName, onClick) {
    const btn = el('button', 'agy-ide-act-btn');
    btn.type = 'button';
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.appendChild(icon(iconName, 20));
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      onClick();
    });
    return btn;
  }

  function smallButton(title, iconName, onClick) {
    const btn = el('button', 'agy-ide-icon-btn');
    btn.type = 'button';
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.appendChild(icon(iconName, 14));
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      onClick();
    });
    return btn;
  }

  /* ---------------- Resizable panes ---------------- */

  function cssVarPx(name) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name);
    const value = parseFloat(raw);
    return isFinite(value) ? value : 0;
  }

  function setVarPx(name, value) {
    document.documentElement.style.setProperty(name, Math.round(value) + 'px');
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), Math.max(min, max));
  }

  function maxSidebarWidth() {
    return window.innerWidth - cssVarPx('--agy-ide-ai') - ACTIVITY_WIDTH - MIN_EDITOR_WIDTH;
  }

  function maxAiWidth() {
    return window.innerWidth - cssVarPx('--agy-ide-sidebar') - ACTIVITY_WIDTH - MIN_EDITOR_WIDTH;
  }

  function startResize(e, kind) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startSidebar = cssVarPx('--agy-ide-sidebar');
    const startAi = cssVarPx('--agy-ide-ai');
    let moved = false;
    document.body.classList.add('agy-resizing');

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      if (dx !== 0) moved = true;
      if (kind === 'ai') {
        setVarPx('--agy-ide-ai', clamp(startAi - dx, MIN_AI_WIDTH, maxAiWidth()));
      } else {
        setVarPx(
          '--agy-ide-sidebar',
          clamp(startSidebar + dx, MIN_SIDEBAR_WIDTH, maxSidebarWidth())
        );
      }
      schedulePreviewBounds();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp);
      document.body.classList.remove('agy-resizing');
      if (moved) persistWidths();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
  }

  function persistWidths() {
    try {
      localStorage.setItem(LS_SIDEBAR_WIDTH, String(Math.round(cssVarPx('--agy-ide-sidebar'))));
      localStorage.setItem(LS_AI_WIDTH, String(Math.round(cssVarPx('--agy-ide-ai'))));
    } catch (_) {}
  }

  function restoreWidths() {
    try {
      const sidebar = parseFloat(localStorage.getItem(LS_SIDEBAR_WIDTH) || '');
      if (isFinite(sidebar)) {
        setVarPx(
          '--agy-ide-sidebar',
          clamp(sidebar, MIN_SIDEBAR_WIDTH, maxSidebarWidth())
        );
      }
      const ai = parseFloat(localStorage.getItem(LS_AI_WIDTH) || '');
      if (isFinite(ai)) {
        setVarPx('--agy-ide-ai', clamp(ai, MIN_AI_WIDTH, maxAiWidth()));
      }
      const outputHeight = parseFloat(localStorage.getItem(LS_OUTPUT_HEIGHT) || '');
      if (isFinite(outputHeight)) {
        setOutputHeight(clamp(outputHeight, MIN_OUTPUT_HEIGHT, maxOutputHeight()));
      }
    } catch (_) {}
  }

  function resetWidths() {
    document.documentElement.style.removeProperty('--agy-ide-sidebar');
    document.documentElement.style.removeProperty('--agy-ide-ai');
    try {
      localStorage.removeItem(LS_SIDEBAR_WIDTH);
      localStorage.removeItem(LS_AI_WIDTH);
    } catch (_) {}
  }

  function maxOutputHeight() {
    return Math.max(MIN_OUTPUT_HEIGHT, Math.round(window.innerHeight * 0.7));
  }

  function setOutputHeight(value) {
    document.documentElement.style.setProperty(
      '--agy-ide-output',
      Math.round(value) + 'px'
    );
  }

  function resetOutputHeight() {
    document.documentElement.style.removeProperty('--agy-ide-output');
    try {
      localStorage.removeItem(LS_OUTPUT_HEIGHT);
    } catch (_) {}
    schedulePreviewBounds();
  }

  function startOutputResize(e) {
    if (state.mode !== 'ide' || e.button !== 0) return;
    if (!ui.output) return;
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startHeight = ui.output.getBoundingClientRect().height;
    let moved = false;
    document.body.classList.add('agy-resizing-v');
    const onMove = (ev) => {
      const dy = ev.clientY - startY;
      if (dy !== 0) moved = true;
      setOutputHeight(clamp(startHeight - dy, MIN_OUTPUT_HEIGHT, maxOutputHeight()));
      schedulePreviewBounds();
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp);
      document.body.classList.remove('agy-resizing-v');
      if (moved && ui.output) {
        try {
          localStorage.setItem(
            LS_OUTPUT_HEIGHT,
            String(Math.round(ui.output.getBoundingClientRect().height))
          );
        } catch (_) {}
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
  }

  function clampWidths() {
    const style = document.documentElement.style;
    if (style.getPropertyValue('--agy-ide-sidebar')) {
      setVarPx(
        '--agy-ide-sidebar',
        clamp(cssVarPx('--agy-ide-sidebar'), MIN_SIDEBAR_WIDTH, maxSidebarWidth())
      );
    }
    if (style.getPropertyValue('--agy-ide-ai')) {
      setVarPx('--agy-ide-ai', clamp(cssVarPx('--agy-ide-ai'), MIN_AI_WIDTH, maxAiWidth()));
    }
    if (style.getPropertyValue('--agy-ide-output')) {
      setOutputHeight(
        clamp(cssVarPx('--agy-ide-output'), MIN_OUTPUT_HEIGHT, maxOutputHeight())
      );
    }
  }

  function resizerKind(target) {
    if (!target || typeof target.closest !== 'function') return '';
    if (target.closest('#agy-ai-resizer')) return 'ai';
    if (target.closest('.agy-ide-resizer')) return 'sidebar';
    return '';
  }

  function onResizerPointerDown(e) {
    if (state.mode !== 'ide' || e.button !== 0) return;
    const kind = resizerKind(e.target);
    if (kind) startResize(e, kind);
  }

  function onResizerDoubleClick(e) {
    if (state.mode !== 'ide') return;
    if (resizerKind(e.target)) resetWidths();
  }

  /* ---------------- Mode switch ---------------- */

  function updateTopOffset() {
    let top = 30;
    const ref =
      document.querySelector('.agy-inset-shell') ||
      document.querySelector('[data-testid="sidebar-split"]');
    if (ref) {
      const r = ref.getBoundingClientRect();
      if (r.top > 0 && r.top < 80) top = Math.round(r.top);
    }
    document.documentElement.style.setProperty('--agy-ide-top', top + 'px');
  }

  function setMode(mode, persist) {
    state.mode = mode === 'ide' ? 'ide' : 'agent';
    const ide = state.mode === 'ide';
    document.body.classList.toggle('agy-ide-mode', ide);
    if (persist !== false) {
      try {
        localStorage.setItem(LS_MODE, state.mode);
      } catch (_) {}
    }
    if (ui.toggleAgent) {
      ui.toggleAgent.dataset.active = ide ? '0' : '1';
      ui.toggleIde.dataset.active = ide ? '1' : '0';
    }
    if (ide) {
      updateTopOffset();
      window.setTimeout(() => {
        updateTopOffset();
        applyPreviewBounds(false);
      }, 250);
      syncAgentWorkspace(false);
    } else {
      deactivatePreview(false);
    }
    if (ui.root) renderAll();
  }

  function createToggle() {
    if (document.getElementById('agy-mode-toggle')) return;
    const box = el('div');
    box.id = 'agy-mode-toggle';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', t('modeGroup'));

    const agent = el('button', null, 'Agent');
    agent.type = 'button';
    agent.dataset.mode = 'agent';
    agent.title = t('agentPage');
    agent.addEventListener('click', () => setMode('agent'));

    const ide = el('button', null, 'IDE');
    ide.type = 'button';
    ide.dataset.mode = 'ide';
    ide.title = t('idePage');
    ide.addEventListener('click', () => setMode('ide'));

    box.append(agent, ide);
    document.body.appendChild(box);
    ui.toggle = box;
    ui.toggleAgent = agent;
    ui.toggleIde = ide;
  }

  /* ---------------- Overlay construction ---------------- */

  function createOverlay() {
    if (document.getElementById('agy-ide-root')) return;

    const root = el('div');
    root.id = 'agy-ide-root';

    const activity = el('div', 'agy-ide-activity');
    const btnExplorer = actionButton(t('explorer'), 'explorer', () => toggleSidebar());
    btnExplorer.classList.add('agy-active');
    const btnOpen = actionButton(t('refreshWorkspace'), 'folderOpen', openFolder);
    const btnRefresh = actionButton(t('refresh'), 'refresh', refreshTree);
    const spacer = el('div', 'agy-ide-act-spacer');
    const btnSettings = actionButton(t('settings'), 'settings', openAgentSettings);
    const btnPanel = actionButton(t('togglePanel'), 'panel', togglePanelDock);
    activity.append(btnExplorer, btnOpen, btnRefresh, spacer, btnSettings, btnPanel);

    const sidebar = el('div', 'agy-ide-sidebar');
    const head = el('div', 'agy-ide-side-head');
    const headTitle = el('span', null, t('explorer'));
    const actions = el('div', 'agy-ide-side-actions');
    actions.append(
      smallButton(t('refreshWorkspace'), 'folderOpen', openFolder),
      smallButton(t('refresh'), 'refresh', refreshTree)
    );
    head.append(headTitle, actions);

    const tree = el('div', 'agy-ide-tree');
    const empty = el('div', 'agy-ide-empty', t('emptyWorkspace'));
    empty.style.whiteSpace = 'pre-line';
    tree.appendChild(empty);

    const foot = el('div', 'agy-ide-side-foot', t('noWorkspace'));
    sidebar.append(head, tree, foot);

    const main = el('div', 'agy-ide-main');
    const tabs = el('div', 'agy-ide-tabs');
    const toolbar = el('div', 'agy-ide-toolbar');
    const content = el('div', 'agy-ide-content');

    const output = el('div', 'agy-ide-output');
    const outputResizer = el('div', 'agy-ide-output-resizer');
    outputResizer.title = t('resizerOutput');
    outputResizer.addEventListener('pointerdown', startOutputResize);
    outputResizer.addEventListener('dblclick', resetOutputHeight);
    const outputHead = el('div', 'agy-ide-output-head');
    const panelTabsEl = el('div', 'agy-ide-panel-tabs');
    const panelTabDefs = [
      ['problems', t('tabProblems'), 'problems'],
      ['output', t('tabOutput'), 'panel'],
      ['debug', t('tabDebug'), 'debug'],
      ['terminal', t('tabTerminal'), 'play']
    ];
    const panelTabButtons = {};
    for (const def of panelTabDefs) {
      const tabBtn = el('button', 'agy-panel-tab');
      tabBtn.type = 'button';
      tabBtn.dataset.tab = def[0];
      tabBtn.appendChild(icon(def[2], 12));
      tabBtn.appendChild(el('span', null, def[1]));
      tabBtn.addEventListener('click', () => setPanelTab(def[0]));
      panelTabsEl.appendChild(tabBtn);
      panelTabButtons[def[0]] = tabBtn;
    }
    const outputStatus = el('span', 'agy-output-status');
    const outputActions = el('div', 'agy-output-actions');
    const btnStop = el('button', 'agy-ide-tool-btn', t('stop'));
    btnStop.type = 'button';
    btnStop.disabled = true;
    btnStop.addEventListener('click', stopOutput);
    const btnClear = el('button', 'agy-ide-tool-btn', t('clearOutput'));
    btnClear.type = 'button';
    btnClear.addEventListener('click', clearPanel);
    const btnOutputClose = el('button', 'agy-ide-icon-btn');
    btnOutputClose.type = 'button';
    btnOutputClose.title = t('close');
    btnOutputClose.setAttribute('aria-label', t('close'));
    btnOutputClose.appendChild(icon('close', 14));
    btnOutputClose.addEventListener('click', () => setOutputOpen(false));
    outputActions.append(btnStop, btnClear, btnOutputClose);
    outputHead.append(panelTabsEl, outputStatus, outputActions);

    const panelBody = el('div', 'agy-ide-panel-body');
    const problemsBody = el('pre', 'agy-ide-output-body agy-panel-page');
    const logBody = el('pre', 'agy-ide-output-body agy-panel-page');
    const debugBody = el('pre', 'agy-ide-output-body agy-panel-page', t('debugHint'));
    const terminalWrap = el('div', 'agy-panel-terminal');
    const outputBody = el('pre', 'agy-ide-output-body', t('terminalHint'));
    const outputInputRow = el('div', 'agy-ide-output-input-row');
    const outputPrompt = el('span', 'agy-output-prompt', '›');
    const outputInput = el('input', 'agy-ide-output-input');
    outputInput.type = 'text';
    outputInput.disabled = true;
    outputInput.spellcheck = false;
    outputInput.placeholder = t('runInputHint');
    outputInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendRunInput();
      }
    });
    outputInputRow.append(outputPrompt, outputInput);
    terminalWrap.append(outputBody, outputInputRow);
    panelBody.append(problemsBody, logBody, debugBody, terminalWrap);
    output.append(outputResizer, outputHead, panelBody);

    const status = el('div', 'agy-ide-status');
    main.append(tabs, toolbar, content, output, status);

    const sideResizer = el('div', 'agy-ide-resizer');
    sideResizer.title = t('resizerSidebar');

    root.append(activity, sidebar, sideResizer, main);
    document.body.appendChild(root);

    const aiResizer = el('div');
    aiResizer.id = 'agy-ai-resizer';
    aiResizer.title = t('resizerAi');
    document.body.appendChild(aiResizer);

    ui.root = root;
    ui.sidebar = sidebar;
    ui.tree = tree;
    ui.foot = foot;
    ui.tabs = tabs;
    ui.toolbar = toolbar;
    ui.content = content;
    ui.status = status;
    ui.output = output;
    ui.outputResizer = outputResizer;
    ui.outputStatus = outputStatus;
    ui.outputBody = outputBody;
    ui.outputInput = outputInput;
    ui.outputInputRow = outputInputRow;
    ui.outputStop = btnStop;
    ui.outputClear = btnClear;
    ui.outputClose = btnOutputClose;
    ui.panelTabs = panelTabButtons;
    ui.panelBody = panelBody;
    ui.problemsBody = problemsBody;
    ui.logBody = logBody;
    ui.debugBody = debugBody;
    ui.terminalWrap = terminalWrap;
    ui.btnExplorer = btnExplorer;
    ui.btnOpen = btnOpen;
    ui.btnRefresh = btnRefresh;
    ui.btnSettings = btnSettings;
    ui.btnPanel = btnPanel;
    ui.headTitle = headTitle;
    ui.emptyEl = empty;
    ui.sideResizer = sideResizer;
    ui.aiResizer = aiResizer;

    renderProblems();
    setPanelTab('terminal');
    renderAll();
  }

  function applyLang() {
    if (!ui.root) return;
    const toggle = document.getElementById('agy-mode-toggle');
    if (toggle) {
      toggle.setAttribute('aria-label', t('modeGroup'));
      if (ui.toggleAgent) ui.toggleAgent.title = t('agentPage');
      if (ui.toggleIde) ui.toggleIde.title = t('idePage');
    }
    ui.headTitle.textContent = t('explorer');
    if (ui.btnExplorer) {
      ui.btnExplorer.title = t('explorer');
      ui.btnExplorer.setAttribute('aria-label', t('explorer'));
    }
    if (ui.btnOpen) {
      ui.btnOpen.title = t('refreshWorkspace');
      ui.btnOpen.setAttribute('aria-label', t('refreshWorkspace'));
    }
    if (ui.btnRefresh) {
      ui.btnRefresh.title = t('refresh');
      ui.btnRefresh.setAttribute('aria-label', t('refresh'));
    }
    if (ui.btnSettings) {
      ui.btnSettings.title = t('settings');
      ui.btnSettings.setAttribute('aria-label', t('settings'));
    }
    if (ui.btnPanel) {
      ui.btnPanel.title = t('togglePanel');
      ui.btnPanel.setAttribute('aria-label', t('togglePanel'));
    }
    if (ui.panelTabs) {
      const labels = {
        problems: 'tabProblems',
        output: 'tabOutput',
        debug: 'tabDebug',
        terminal: 'tabTerminal'
      };
      for (const key of Object.keys(labels)) {
        const btn = ui.panelTabs[key];
        if (!btn) continue;
        const span = btn.querySelector('span');
        if (span) span.textContent = t(labels[key]);
      }
    }
    if (ui.debugBody) ui.debugBody.textContent = t('debugHint');
    if (ui.problemsBody) renderProblems();
    if (ui.emptyEl && !state.rootDir) ui.emptyEl.textContent = t('emptyWorkspace');
    if (ui.sideResizer) ui.sideResizer.title = t('resizerSidebar');
    if (ui.outputResizer) ui.outputResizer.title = t('resizerOutput');
    if (ui.aiResizer) ui.aiResizer.title = t('resizerAi');
    if (ui.outputStop) ui.outputStop.textContent = t('stop');
    if (ui.outputClear) ui.outputClear.textContent = t('clearOutput');
    if (ui.outputInput) ui.outputInput.placeholder = t('runInputHint');
    if (ui.outputClose) {
      ui.outputClose.title = t('close');
      ui.outputClose.setAttribute('aria-label', t('close'));
    }
    if (!state.rootPath) setFoot(t('noWorkspace'));
    ui.sidebar.querySelectorAll('.agy-ide-icon-btn').forEach((btn, i) => {
      const key = i === 0 ? 'refreshWorkspace' : 'refresh';
      btn.title = t(key);
      btn.setAttribute('aria-label', t(key));
    });
    renderAll();
  }

  function toggleSidebar() {
    if (!ui.root) return;
    const collapsed = ui.root.classList.toggle('agy-sidebar-collapsed');
    ui.btnExplorer.classList.toggle('agy-active', !collapsed);
    schedulePreviewBounds();
  }

  /* ---------------- Workspace (follows Agent project) ---------------- */

  function joinPath(parent, name) {
    return String(parent).replace(/[\\/]+$/, '') + '/' + name;
  }

  function baseName(p) {
    const parts = String(p).replace(/[\\/]+$/, '').split(/[\\/]/);
    return parts[parts.length - 1] || String(p);
  }

  function nodeDirHandle(absPath, name) {
    return {
      kind: 'directory',
      name,
      async *entries() {
        const list = await window.agyIdeHost.listDir(absPath);
        for (const item of list) {
          const child = joinPath(absPath, item.name);
          yield [
            item.name,
            item.kind === 'directory'
              ? nodeDirHandle(child, item.name)
              : nodeFileHandle(child, item.name)
          ];
        }
      },
      async getDirectoryHandle(childName) {
        return nodeDirHandle(joinPath(absPath, childName), childName);
      },
      async getFileHandle(childName) {
        return nodeFileHandle(joinPath(absPath, childName), childName);
      }
    };
  }

  function nodeFileHandle(absPath, name) {
    return {
      kind: 'file',
      name,
      async getInfo() {
        return window.agyIdeHost.stat(absPath);
      },
      async getFile() {
        const info = await window.agyIdeHost.stat(absPath);
        const base64 = await window.agyIdeHost.readBase64(absPath);
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return new File([bytes], name, {
          lastModified: (info && info.mtimeMs) || Date.now()
        });
      },
      async createWritable() {
        let next = '';
        return {
          async write(value) {
            next = typeof value === 'string' ? value : String(value);
          },
          async close() {
            await window.agyIdeHost.writeText(absPath, next);
          }
        };
      }
    };
  }

  function currentAgentProject() {
    const trigger = document.querySelector('[data-testid="project-selector-trigger"]');
    if (!trigger) return '';
    const label = trigger.getAttribute('aria-label') || '';
    const m = label.match(/[:：]\s*(.+)$/);
    const name = m ? m[1].trim() : (trigger.textContent || '').trim();
    if (!name) return '';
    // Placeholder text shown when no project is selected.
    if (/^(select project|choose project)/i.test(name)) return '';
    return name;
  }

  function clearWorkspace() {
    if (state.previewOpen || state.previewTabPath) {
      deactivatePreview(true);
    }
    if (state.outputRunId) {
      try {
        window.agyIdeHost.runStop(state.outputRunId);
      } catch (_) {}
      state.outputRunId = '';
      state.outputRunning = false;
      if (ui.outputStop) ui.outputStop.disabled = true;
      setRunInputEnabled(false);
    }
    for (const tab of state.openTabs) {
      if (tab.objectUrl) {
        try {
          URL.revokeObjectURL(tab.objectUrl);
        } catch (_) {}
      }
    }
    state.openTabs = [];
    state.activePath = null;
    state.selectedRow = null;
    state.treeRows.clear();
    for (const url of state.assetCache.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    }
    state.assetCache.clear();
  }

  function showEmptyWorkspace() {
    ui.tree.textContent = '';
    ui.emptyEl = el('div', 'agy-ide-empty', t('emptyWorkspace'));
    ui.emptyEl.style.whiteSpace = 'pre-line';
    ui.tree.appendChild(ui.emptyEl);
  }

  async function syncAgentWorkspace(force) {
    const host = window.agyIdeHost;
    if (!host || !host.readProjects) {
      setFoot(t('noHost'));
      return false;
    }
    const name = currentAgentProject();
    if (!name) return false;
    if (!force && name === state.projectName && state.rootDir) return false;

    let projects = [];
    try {
      projects = await host.readProjects();
    } catch (_) {
      return false;
    }
    const project = (projects || []).find((p) => p && p.name === name);
    const folders = project && project.folders ? project.folders : [];
    if (!folders.length) {
      state.projectName = name;
      if (state.rootDir) {
        clearWorkspace();
        state.rootDir = null;
        state.rootPath = '';
        state.rootName = '';
        showEmptyWorkspace();
        renderAll();
      }
      setFoot(t('noProjectFolder', { name }));
      return false;
    }
    const folder = folders[0];
    if (!force && state.rootPath === folder && state.rootDir) return false;
    if (state.rootPath !== folder) clearWorkspace();
    state.projectName = name;
    state.rootPath = folder;
    state.rootName = baseName(folder) || name;
    await setRoot(nodeDirHandle(folder, state.rootName));
    return true;
  }

  async function openFolder() {
    await syncAgentWorkspace(true);
  }

  async function setRoot(dir) {
    state.rootDir = dir;
    state.rootName = dir.name || state.rootName;
    setFoot(state.rootName || t('noWorkspace'));
    if (ui.foot) ui.foot.title = state.rootPath || '';
    ui.tree.textContent = '';
    state.treeRows.clear();
    state.selectedRow = null;
    await listInto(dir, ui.tree, '', 0);
    renderAll();
  }

  async function refreshTree() {
    if (!state.rootDir) {
      await syncAgentWorkspace(true);
      return;
    }
    ui.tree.textContent = '';
    state.treeRows.clear();
    state.selectedRow = null;
    await listInto(state.rootDir, ui.tree, '', 0);
  }

  /* ---------------- Run / output ---------------- */

  function setOutputOpen(open) {
    state.outputOpen = !!open;
    if (ui.root) ui.root.classList.toggle('agy-output-open', state.outputOpen);
    if (ui.btnPanel) ui.btnPanel.classList.toggle('agy-active', state.outputOpen);
    schedulePreviewBounds();
  }

  function togglePanelDock() {
    setOutputOpen(!state.outputOpen);
  }

  function openAgentSettings() {
    setMode('agent');
    window.setTimeout(() => {
      const btn = document.querySelector('[data-testid="settings-button"]');
      if (btn && typeof btn.click === 'function') btn.click();
    }, 180);
  }

  function renderProblems() {
    if (!ui.problemsBody) return;
    ui.problemsBody.textContent =
      state.problems && state.problems.length
        ? state.problems.join('\n')
        : t('noProblems');
    ui.problemsBody.classList.toggle('agy-panel-hint', !state.problems.length);
  }

  function addProblem(text) {
    if (!text) return;
    state.problems.push(text);
    while (state.problems.length > 200) state.problems.shift();
    renderProblems();
  }

  function appendLog(text) {
    if (!ui.logBody || !text) return;
    ui.logBody.textContent += text;
    if (ui.logBody.textContent.length > 120000) {
      ui.logBody.textContent = ui.logBody.textContent.slice(-90000);
    }
    ui.logBody.scrollTop = ui.logBody.scrollHeight;
  }

  function setPanelTab(name) {
    if (!ui.panelBody) return;
    state.panelTab = name || 'terminal';
    if (ui.panelTabs) {
      for (const key of Object.keys(ui.panelTabs)) {
        ui.panelTabs[key].classList.toggle('agy-active', key === state.panelTab);
      }
    }
    const pages = {
      problems: ui.problemsBody,
      output: ui.logBody,
      debug: ui.debugBody,
      terminal: ui.terminalWrap
    };
    for (const key of Object.keys(pages)) {
      if (pages[key]) pages[key].hidden = key !== state.panelTab;
    }
    if (ui.outputStatus) {
      ui.outputStatus.style.display = state.panelTab === 'terminal' ? '' : 'none';
    }
    if (ui.outputStop) {
      ui.outputStop.style.display = state.panelTab === 'terminal' ? '' : 'none';
    }
  }

  function clearPanel() {
    if (state.panelTab === 'problems') {
      state.problems = [];
      renderProblems();
      return;
    }
    if (state.panelTab === 'output') {
      if (ui.logBody) ui.logBody.textContent = '';
      return;
    }
    if (state.panelTab === 'debug') return;
    clearOutput();
  }

  function outputHeader(text, isError) {
    if (!ui.outputStatus) return;
    ui.outputStatus.textContent = text || '';
    ui.outputStatus.classList.toggle('agy-output-error', !!isError);
  }

  function clearOutput() {
    if (ui.outputBody) ui.outputBody.textContent = '';
  }

  function setRunInputEnabled(enabled) {
    if (!ui.outputInput) return;
    ui.outputInput.disabled = !enabled;
    if (enabled) ui.outputInput.focus();
  }

  function sendRunInput() {
    if (!state.outputRunId || !ui.outputInput) return;
    const text = ui.outputInput.value;
    if (!text.trim()) return;
    ui.outputInput.value = '';
    appendOutput(text + '\n', 'in');
    try {
      window.agyIdeHost.runInput(state.outputRunId, text);
    } catch (_) {}
  }

  function appendOutput(text, kind) {
    if (!ui.outputBody || !text) return;
    const span = document.createElement('span');
    if (kind === 'err') span.className = 'agy-out-err';
    else if (kind === 'cmd') span.className = 'agy-out-cmd';
    else if (kind === 'in') span.className = 'agy-out-in';
    span.textContent = text;
    ui.outputBody.appendChild(span);
    while (ui.outputBody.childNodes.length > 4000) {
      ui.outputBody.removeChild(ui.outputBody.firstChild);
    }
    ui.outputBody.scrollTop = ui.outputBody.scrollHeight;
  }

  function runPlanFor(tab) {
    if (!state.rootPath || !tab || !tab.path) return null;
    const ext = extOf(tab.name);
    const abs = joinPath(state.rootPath, tab.path);
    const slash = abs.lastIndexOf('/');
    const cwd = slash > 0 ? abs.slice(0, slash) : state.rootPath;
    if (ext === 'js' || ext === 'mjs' || ext === 'cjs') {
      return { command: 'node', args: [abs], cwd, label: 'node "' + abs + '"' };
    }
    if (ext === 'py') {
      return { command: 'python', args: [abs], cwd, label: 'python "' + abs + '"' };
    }
    if (ext === 'bat' || ext === 'cmd') {
      return {
        command: 'cmd.exe',
        args: ['/d', '/s', '/c', 'call', abs],
        cwd,
        label: 'cmd /c call "' + abs + '"'
      };
    }
    if (ext === 'ps1') {
      return {
        command: 'powershell.exe',
        args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', abs],
        cwd,
        label: 'powershell -File "' + abs + '"'
      };
    }
    if (ext === 'sh' || ext === 'bash') {
      return { command: 'bash', args: [abs], cwd, label: 'bash "' + abs + '"' };
    }
    return null;
  }

  async function runActiveFile() {
    const tab = activeTab();
    const plan = tab ? runPlanFor(tab) : null;
    if (!plan) {
      setStatusMessage(t('cannotRun'), true);
      return;
    }
    const host = window.agyIdeHost;
    if (!host || !host.runStart) {
      setStatusMessage(t('runFailed') + t('noHost'), true);
      return;
    }
    // Run the file on disk: persist unsaved edits first.
    if (tab.dirty && (tab.kind === 'text' || tab.kind === 'markdown')) {
      await saveTab(tab);
    }
    if (state.outputRunId) stopOutput();
    setOutputOpen(true);
    setPanelTab('terminal');
    clearOutput();
    state.runLabel = plan.label;
    appendLog('▶ ' + plan.label + '\n');
    state.outputStopped = false;
    state.outputRunning = true;
    const runId = 'run-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    state.outputRunId = runId;
    if (ui.outputStop) ui.outputStop.disabled = false;
    setRunInputEnabled(false);
    outputHeader(t('running'), false);
    appendOutput('$ ' + plan.label + '\n', 'cmd');

    let result;
    try {
      result = await host.runStart({
        id: runId,
        command: plan.command,
        args: plan.args,
        cwd: plan.cwd
      });
    } catch (e) {
      result = { ok: false, error: e && e.message ? e.message : String(e) };
    }
    if (state.outputRunId !== runId) return;
    if (!result || !result.ok) {
      state.outputRunning = false;
      state.outputRunId = '';
      if (ui.outputStop) ui.outputStop.disabled = true;
      const reason = (result && result.error) || 'failed';
      appendOutput(reason + '\n', 'err');
      outputHeader(t('runFailed') + reason, true);
      addProblem(t('runFailed') + reason);
      appendLog(t('runFailed') + reason + '\n');
    } else {
      setRunInputEnabled(true);
    }
  }

  function stopOutput() {
    if (!state.outputRunId) return;
    state.outputStopped = true;
    setRunInputEnabled(false);
    try {
      window.agyIdeHost.runStop(state.outputRunId);
    } catch (_) {}
  }

  function finishOutput(code) {
    const stopped = state.outputStopped;
    state.outputRunning = false;
    state.outputRunId = '';
    state.outputStopped = false;
    if (ui.outputStop) ui.outputStop.disabled = true;
    setRunInputEnabled(false);
    if (stopped) {
      outputHeader(t('runStopped'), true);
    } else if (code === 0) {
      outputHeader(t('exitOk'), false);
    } else {
      outputHeader(t('exitCode', { code: code == null ? '?' : code }), true);
    }
  }

  function handleRunEvent(event) {
    if (!event || event.id !== state.outputRunId) return;
    if (event.type === 'stdout') {
      appendOutput(event.text, '');
    } else if (event.type === 'stderr') {
      appendOutput(event.text, 'err');
    } else if (event.type === 'error') {
      appendOutput(event.text + '\n', 'err');
      addProblem(t('runFailed') + event.text);
      appendLog(t('runFailed') + event.text + '\n');
      finishOutput(-1);
    } else if (event.type === 'exit') {
      const code = event.code == null ? '?' : event.code;
      if (state.outputStopped) {
        appendLog(t('runStopped') + ' — ' + state.runLabel + '\n');
      } else {
        appendLog(t('exitCode', { code }) + ' — ' + state.runLabel + '\n');
        if (event.code !== 0) {
          addProblem(state.runLabel + ' ' + t('exitCode', { code }));
        }
      }
      finishOutput(event.code);
    }
  }

  /* ---------------- Built-in browser preview (HTML) ---------------- */

  function isHtmlName(name) {
    const ext = extOf(name);
    return ext === 'html' || ext === 'htm';
  }

  function previewBridge() {
    return window.electronNative && window.electronNative.wcvBrowser
      ? window.electronNative.wcvBrowser
      : null;
  }

  function deactivatePreview(dispose) {
    const wasOpen = state.previewOpen;
    state.previewOpen = false;
    state.previewTabPath = '';
    document.body.classList.remove('agy-browser-preview');
    const wcv = previewBridge();
    if (!wcv) return;
    try {
      if (dispose) wcv.dispose(PREVIEW_TAB_KEY);
      else if (wasOpen) wcv.hide(PREVIEW_TAB_KEY);
    } catch (_) {}
  }

  let previewFrame = 0;

  function schedulePreviewBounds() {
    if (!state.previewOpen || previewFrame) return;
    previewFrame = window.requestAnimationFrame(() => {
      previewFrame = 0;
      applyPreviewBounds(false);
    });
  }

  function applyPreviewBounds(show) {
    const wcv = previewBridge();
    if (!wcv || !state.previewOpen || !ui.content) return;
    const r = ui.content.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const bounds = {
      x: Math.round(r.left),
      y: Math.round(r.top),
      width: Math.round(r.width),
      height: Math.round(r.height)
    };
    try {
      if (show) wcv.show(PREVIEW_TAB_KEY, bounds);
      else wcv.setBounds(PREVIEW_TAB_KEY, bounds);
    } catch (_) {}
  }

  async function openPreview(tab) {
    const host = window.agyIdeHost;
    const wcv = previewBridge();
    if (!tab || !state.rootPath || !host || typeof host.previewUrl !== 'function' || !wcv) {
      setStatusMessage(t('previewUnavailable'), true);
      return;
    }
    const abs = joinPath(state.rootPath, tab.path);
    let result;
    try {
      result = await host.previewUrl(abs);
    } catch (e) {
      result = { ok: false, error: e && e.message ? e.message : String(e) };
    }
    if (!result || !result.ok) {
      setStatusMessage(t('previewFailed') + ((result && result.error) || ''), true);
      return;
    }
    try {
      // Recreate the tab so a new file always loads its own URL.
      await wcv.dispose(PREVIEW_TAB_KEY);
    } catch (_) {}
    try {
      await wcv.acquire({
        tabKey: PREVIEW_TAB_KEY,
        partition: PREVIEW_PARTITION,
        initialUrl: result.url
      });
    } catch (e) {
      setStatusMessage(t('previewFailed') + (e && e.message ? e.message : e), true);
      return;
    }
    state.previewOpen = true;
    state.previewTabPath = tab.path;
    document.body.classList.add('agy-browser-preview');
    renderAll();
    applyPreviewBounds(true);
  }

  async function togglePreview() {
    if (state.previewOpen) {
      deactivatePreview(false);
      renderAll();
      return;
    }
    await openPreview(activeTab());
  }

  async function listInto(dirHandle, container, basePath, depth) {
    const entries = [];
    try {
      for await (const [name, handle] of dirHandle.entries()) {
        if (name === '.git') continue;
        entries.push({ name, handle });
      }
    } catch (e) {
      container.appendChild(
        el('div', 'agy-ide-empty', t('readDirFailed') + (e && e.message ? e.message : e))
      );
      return;
    }
    entries.sort((a, b) => {
      const ad = a.handle.kind === 'directory' ? 0 : 1;
      const bd = b.handle.kind === 'directory' ? 0 : 1;
      if (ad !== bd) return ad - bd;
      return a.name.localeCompare(b.name, undefined, { numeric: true });
    });
    if (!entries.length) {
      container.appendChild(el('div', 'agy-ide-empty', t('emptyFolder')));
      return;
    }
    for (const entry of entries) {
      container.appendChild(buildEntry(entry, dirHandle, basePath, depth));
    }
  }

  function buildEntry(entry, dirHandle, basePath, depth) {
    const path = basePath ? basePath + '/' + entry.name : entry.name;
    const wrap = el('div', 'agy-ide-entry');
    const row = el('button', 'agy-ide-row');
    row.type = 'button';
    row.style.paddingLeft = 6 + depth * 14 + 'px';
    row.title = path;

    const isDir = entry.handle.kind === 'directory';
    const chev = el('span', 'agy-ide-chevron');
    if (isDir) chev.appendChild(icon('chevron', 12));
    const fileIcon = el('span', 'agy-ide-file-icon');
    fileIcon.appendChild(icon(isDir ? 'folder' : 'file', 14));
    const name = el('span', 'agy-ide-name', entry.name);
    row.append(chev, fileIcon, name);
    wrap.appendChild(row);

    if (isDir) {
      const children = el('div', 'agy-ide-children');
      wrap.appendChild(children);
      const node = {
        path,
        name: entry.name,
        handle: entry.handle,
        dirHandle,
        depth,
        loaded: false,
        row,
        chev,
        children
      };
      row.addEventListener('click', () => toggleDir(node));
    } else {
      state.treeRows.set(path, row);
      row.addEventListener('click', () => openFile({
        path,
        name: entry.name,
        handle: entry.handle,
        dirHandle
      }));
    }
    return wrap;
  }

  async function toggleDir(node) {
    const open = !node.children.classList.contains('agy-open');
    if (!node.loaded) {
      node.loaded = true;
      await listInto(node.handle, node.children, node.path, node.depth + 1);
    }
    node.children.classList.toggle('agy-open', open);
    node.chev.classList.toggle('agy-open', open);
  }

  /* ---------------- Tabs / files ---------------- */

  function extOf(name) {
    const lower = String(name).toLowerCase();
    const idx = lower.lastIndexOf('.');
    if (idx <= 0) return lower;
    return lower.slice(idx + 1);
  }

  function kindOf(name) {
    const ext = extOf(name);
    if (ext === 'md' || ext === 'markdown' || ext === 'mdx') return 'markdown';
    if (IMAGE_EXT.has(ext)) return 'image';
    if (VIDEO_EXT.has(ext)) return 'video';
    if (AUDIO_EXT.has(ext)) return 'audio';
    if (TEXT_EXT.has(ext)) return 'text';
    return 'binary';
  }

  function activeTab() {
    if (!state.activePath) return null;
    return state.openTabs.find((t) => t.path === state.activePath) || null;
  }

  async function openFile(entry) {
    const existing = state.openTabs.find((t) => t.path === entry.path);
    if (existing) {
      state.activePath = existing.path;
      markSelected(existing.path);
      renderAll();
      return;
    }
    const tab = {
      path: entry.path,
      name: entry.name,
      handle: entry.handle,
      dirHandle: entry.dirHandle,
      kind: kindOf(entry.name),
      mode: null,
      content: '',
      dirty: false,
      objectUrl: null,
      size: 0,
      error: null,
      loading: true,
      cursor: { line: 1, col: 1 }
    };
    state.openTabs.push(tab);
    state.activePath = tab.path;
    markSelected(tab.path);
    renderAll();

    await loadTab(tab);
    if (tab.kind === 'markdown') tab.mode = 'preview';
    if (state.activePath === tab.path) renderAll();
  }

  async function loadTab(tab) {
    try {
      if (tab.kind === 'binary') {
        tab.error = t('unsupportedPreview');
        tab.loading = false;
        return;
      }
      // Check the size before reading: a single huge file would block the
      // renderer and freeze the whole window.
      let size = null;
      if (typeof tab.handle.getInfo === 'function') {
        try {
          const info = await tab.handle.getInfo();
          if (info && typeof info.size === 'number') size = info.size;
        } catch (_) {}
      }
      const isMedia = tab.kind === 'image' || tab.kind === 'video' || tab.kind === 'audio';
      if (size != null) {
        tab.size = size;
        if (isMedia && size > MAX_MEDIA_SIZE) {
          tab.error = t('mediaTooLarge');
          tab.loading = false;
          return;
        }
        if (!isMedia && size > MAX_TEXT_SIZE) {
          tab.error = t('fileTooLarge');
          tab.loading = false;
          return;
        }
      }
      const file = await tab.handle.getFile();
      tab.size = file.size;
      if (isMedia) {
        tab.objectUrl = URL.createObjectURL(file);
      } else if (tab.kind === 'markdown' || tab.kind === 'text') {
        if (file.size > MAX_TEXT_SIZE) {
          tab.error = t('fileTooLarge');
        } else {
          tab.content = await file.text();
        }
      } else {
        tab.error = t('unsupportedPreview');
      }
    } catch (e) {
      tab.error = t('readFailed') + (e && e.message ? e.message : e);
    }
    tab.loading = false;
  }

  function closeTab(path) {
    const idx = state.openTabs.findIndex((t) => t.path === path);
    if (idx < 0) return;
    const tab = state.openTabs[idx];
    if (tab.objectUrl) {
      try {
        URL.revokeObjectURL(tab.objectUrl);
      } catch (_) {}
    }
    state.openTabs.splice(idx, 1);
    if (state.activePath === path) {
      const next = state.openTabs[Math.min(idx, state.openTabs.length - 1)];
      state.activePath = next ? next.path : null;
    }
    renderAll();
    if (state.activePath) markSelected(state.activePath);
  }

  function markSelected(path) {
    if (state.selectedRow) state.selectedRow.classList.remove('agy-selected');
    const row = state.treeRows.get(path);
    if (row) {
      row.classList.add('agy-selected');
      state.selectedRow = row;
    } else {
      state.selectedRow = null;
    }
  }

  async function saveTab(tab) {
    if (!tab || (tab.kind !== 'text' && tab.kind !== 'markdown')) return;
    try {
      const writable = await tab.handle.createWritable();
      await writable.write(tab.content);
      await writable.close();
      tab.dirty = false;
      refreshDirtyUI(tab);
      setStatusMessage(t('saved', { name: tab.name }), false);
    } catch (e) {
      setStatusMessage(t('saveFailed') + (e && e.message ? e.message : e), true);
    }
  }

  function refreshDirtyUI(tab) {
    if (!tab) return;
    if (tab._tabEl) {
      let dot = tab._tabEl.querySelector('.agy-tab-dot');
      if (tab.dirty && !dot) {
        tab._tabEl.insertBefore(el('span', 'agy-tab-dot'), tab._tabEl.firstChild);
      } else if (!tab.dirty && dot) {
        dot.remove();
      }
    }
    if (tab._saveBtn) tab._saveBtn.disabled = !tab.dirty;
  }

  /* ---------------- Rendering ---------------- */

  function renderAll() {
    if (!ui.root) return;
    renderTabs();
    renderToolbar();
    renderContent();
    renderStatus();
  }

  function renderTabs() {
    ui.tabs.textContent = '';
    ui.tabs.style.display = state.openTabs.length ? 'flex' : 'none';
    for (const tab of state.openTabs) {
      const item = el('div', 'agy-ide-tab');
      item.tabIndex = 0;
      item.title = tab.path;
      if (tab.path === state.activePath) item.classList.add('agy-active');
      if (tab.dirty) item.appendChild(el('span', 'agy-tab-dot'));
      const name = el('span', 'agy-tab-name', tab.name);
      item.appendChild(name);

      const close = el('button', 'agy-tab-close');
      close.type = 'button';
      close.title = t('close');
      close.appendChild(icon('close', 12));
      close.addEventListener('click', (e) => {
        e.stopPropagation();
        closeTab(tab.path);
      });
      item.appendChild(close);

      item.addEventListener('click', () => {
        state.activePath = tab.path;
        markSelected(tab.path);
        renderAll();
      });
      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          state.activePath = tab.path;
          markSelected(tab.path);
          renderAll();
        }
      });
      tab._tabEl = item;
      ui.tabs.appendChild(item);
    }
  }

  function renderToolbar() {
    ui.toolbar.textContent = '';
    const tab = activeTab();
    if (!tab) return;
    const crumb = el('div', 'agy-ide-breadcrumb', tab.path);
    ui.toolbar.appendChild(crumb);

    if (isHtmlName(tab.name)) {
      const isPreviewing = state.previewOpen && state.previewTabPath === tab.path;
      const previewBtn = el('button', 'agy-ide-tool-btn agy-run-btn');
      previewBtn.type = 'button';
      previewBtn.title = isPreviewing ? t('exitPreview') : t('preview');
      previewBtn.appendChild(icon(isPreviewing ? 'close' : 'eye', 12));
      previewBtn.appendChild(el('span', null, isPreviewing ? t('exitPreview') : t('preview')));
      previewBtn.addEventListener('click', togglePreview);
      ui.toolbar.appendChild(previewBtn);
    }

    const plan = runPlanFor(tab);
    if (plan) {
      const runBtn = el('button', 'agy-ide-tool-btn agy-run-btn');
      runBtn.type = 'button';
      runBtn.title = plan.label;
      runBtn.appendChild(icon('play', 12));
      const label = el('span', null, t('run'));
      runBtn.appendChild(label);
      runBtn.addEventListener('click', () => runActiveFile());
      ui.toolbar.appendChild(runBtn);
    }

    if (tab.kind === 'markdown') {
      const modeBtn = el(
        'button',
        'agy-ide-tool-btn',
        tab.mode === 'preview' ? t('edit') : t('preview')
      );
      modeBtn.type = 'button';
      modeBtn.addEventListener('click', () => {
        tab.mode = tab.mode === 'preview' ? 'edit' : 'preview';
        renderAll();
      });
      ui.toolbar.appendChild(modeBtn);
    }
    if (tab.kind === 'text' || tab.kind === 'markdown') {
      const saveBtn = el('button', 'agy-ide-tool-btn', t('save'));
      saveBtn.type = 'button';
      saveBtn.disabled = !tab.dirty;
      saveBtn.addEventListener('click', () => saveTab(tab));
      ui.toolbar.appendChild(saveBtn);
      tab._saveBtn = saveBtn;
    } else {
      tab._saveBtn = null;
    }
  }

  function renderContent() {
    ui.content.textContent = '';
    const tab = activeTab();
    if (state.previewOpen && (!tab || tab.path !== state.previewTabPath)) {
      deactivatePreview(false);
    }
    if (!tab) {
      showWelcome();
      return;
    }
    if (state.previewOpen && tab.path === state.previewTabPath) {
      // The native built-in browser is covering this area.
      return;
    }
    if (tab.loading) {
      showInfo(tab.name, t('loading'));
      return;
    }
    if (tab.error) {
      showInfo(tab.name, tab.error);
      return;
    }
    if (tab.kind === 'image') {
      renderMedia(tab);
      return;
    }
    if (tab.kind === 'video' || tab.kind === 'audio') {
      renderMedia(tab);
      return;
    }
    if (tab.kind === 'markdown' && tab.mode === 'preview') {
      renderPreview(tab);
      return;
    }
    if (tab.kind === 'text' || tab.kind === 'markdown') {
      renderCodeEditor(tab);
      return;
    }
    showInfo(tab.name, t('unsupportedPreview'));
  }

  function showWelcome() {
    const box = el('div', 'agy-ide-info');
    box.appendChild(el('div', 'agy-info-title', t('welcomeTitle')));
    box.appendChild(el('div', 'agy-info-sub', t('welcomeSub')));
    const btn = el('button', 'agy-ide-tool-btn', t('refreshWorkspace'));
    btn.type = 'button';
    btn.style.marginTop = '6px';
    btn.addEventListener('click', openFolder);
    box.appendChild(btn);
    ui.content.appendChild(box);
  }

  function showInfo(title, sub) {
    const box = el('div', 'agy-ide-info');
    box.appendChild(el('div', 'agy-info-title', title));
    if (sub) box.appendChild(el('div', 'agy-info-sub', sub));
    ui.content.appendChild(box);
  }

  function renderMedia(tab) {
    const wrap = el('div', 'agy-ide-media');
    if (tab.kind === 'image') {
      const img = el('img');
      img.alt = tab.name;
      img.src = tab.objectUrl;
      wrap.appendChild(img);
    } else if (tab.kind === 'video') {
      const video = el('video');
      video.controls = true;
      video.src = tab.objectUrl;
      wrap.appendChild(video);
    } else {
      const audio = el('audio');
      audio.controls = true;
      audio.src = tab.objectUrl;
      wrap.appendChild(audio);
    }
    ui.content.appendChild(wrap);
  }

  /* ---------------- Code editor ---------------- */

  function renderCodeEditor(tab) {
    const wrap = el('div', 'agy-ide-code');
    const gutter = el('div', 'agy-ide-gutter');
    const gutterInner = el('div', 'agy-ide-gutter-inner');
    gutter.appendChild(gutterInner);

    const area = el('div', 'agy-ide-codearea');
    const pre = el('pre', 'agy-ide-pre');
    const textarea = el('textarea', 'agy-ide-textarea');
    textarea.spellcheck = false;
    textarea.setAttribute('autocapitalize', 'off');
    textarea.setAttribute('autocomplete', 'off');
    textarea.value = tab.content;
    area.append(pre, textarea);
    wrap.append(gutter, area);
    ui.content.appendChild(wrap);

    const lang = langOf(tab.name);
    let highlightTimer = 0;

    function updateGutter() {
      const count = tab.content ? tab.content.split('\n').length : 1;
      let out = '';
      for (let i = 1; i <= count; i++) out += i + '\n';
      gutterInner.textContent = out;
    }

    function syncScroll() {
      pre.scrollTop = textarea.scrollTop;
      pre.scrollLeft = textarea.scrollLeft;
      gutterInner.style.transform = 'translateY(' + -textarea.scrollTop + 'px)';
    }

    function repaint() {
      pre.textContent = '';
      pre.appendChild(highlightCode(tab.content, lang));
      syncScroll();
    }

    function updateCursor() {
      const pos = textarea.selectionStart || 0;
      const before = textarea.value.slice(0, pos);
      const line = before.split('\n').length;
      const col = pos - before.lastIndexOf('\n');
      tab.cursor = { line, col };
      renderStatus();
    }

    textarea.addEventListener('scroll', syncScroll);
    textarea.addEventListener('keyup', updateCursor);
    textarea.addEventListener('click', updateCursor);
    textarea.addEventListener('select', updateCursor);
    textarea.addEventListener('input', () => {
      tab.content = textarea.value;
      tab.dirty = true;
      updateGutter();
      refreshDirtyUI(tab);
      updateCursor();
      window.clearTimeout(highlightTimer);
      highlightTimer = window.setTimeout(repaint, 120);
    });

    updateGutter();
    repaint();
    updateCursor();
    window.setTimeout(() => {
      if (document.activeElement !== textarea) textarea.focus();
      syncScroll();
    }, 30);
  }

  /* ---------------- Syntax highlighting ---------------- */

  const KW_JS =
    'break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|function|if|import|in|instanceof|let|new|return|super|switch|this|throw|try|typeof|var|void|while|with|yield|async|await|of|static|true|false|null|undefined';
  const KW_PY =
    'and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|True|False|None|self';
  const KW_SH =
    'if|then|else|elif|fi|for|while|do|done|case|esac|function|in|return|export|local|echo|cd|set|unset|read|source';

  const SYNTAX = {
    js: {
      pattern:
        '\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`|\\b(?:' +
        KW_JS +
        ')\\b|\\b\\d+(?:\\.\\d+)?\\b',
      comment: /^(\/\/|\/\*)/,
      string: /^["'`]/,
      number: /^\d/
    },
    py: {
      pattern:
        '#[^\\n]*|"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|\\b(?:' +
        KW_PY +
        ')\\b|\\b\\d+(?:\\.\\d+)?\\b',
      comment: /^#/,
      string: /^["']/,
      number: /^\d/
    },
    sh: {
      pattern:
        '#[^\\n]*|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|\\b(?:' +
        KW_SH +
        ')\\b|\\b\\d+\\b',
      comment: /^#/,
      string: /^["']/,
      number: /^\d/
    },
    json: {
      pattern:
        '"(?:\\\\.|[^"\\\\\\n])*"|\\b(?:true|false|null)\\b|-?\\b\\d+(?:\\.\\d+)?\\b',
      comment: /$^/,
      string: /^"/,
      number: /^-?\d/
    },
    css: {
      pattern:
        '\\/\\*[\\s\\S]*?\\*\\/|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|#[0-9a-fA-F]{3,8}\\b|-?\\d+(?:\\.\\d+)?(?:px|em|rem|%|vh|vw|s|ms|deg)?\\b',
      comment: /^\/\*/,
      string: /^["']/,
      number: /^(?:-?\d|#)/
    },
    html: {
      pattern: '<!--[\\s\\S]*?-->|<\\/?[a-zA-Z][^>]*>',
      comment: /^<!--/,
      string: /$^/,
      number: /$^/,
      tag: /^</
    }
  };

  function langOf(name) {
    const ext = extOf(name);
    if (ext === 'js' || ext === 'mjs' || ext === 'cjs' || ext === 'jsx') return 'js';
    if (ext === 'ts' || ext === 'tsx') return 'js';
    if (ext === 'json' || ext === 'jsonc') return 'json';
    if (ext === 'css' || ext === 'scss' || ext === 'sass' || ext === 'less') return 'css';
    if (ext === 'html' || ext === 'htm' || ext === 'vue' || ext === 'svelte' || ext === 'xml' || ext === 'svg') return 'html';
    if (ext === 'py') return 'py';
    if (ext === 'sh' || ext === 'bash' || ext === 'zsh' || ext === 'bat' || ext === 'cmd' || ext === 'ps1') return 'sh';
    return '';
  }

  function highlightCode(text, lang) {
    const frag = document.createDocumentFragment();
    const spec = SYNTAX[lang];
    if (!spec || !text) {
      frag.appendChild(document.createTextNode(text || ''));
      return frag;
    }
    const re = new RegExp(spec.pattern, 'g');
    let last = 0;
    let m;
    while ((m = re.exec(text))) {
      if (m.index > last) {
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      }
      const tok = m[0];
      let cls = 'tok-kw';
      if (spec.comment.test(tok)) cls = 'tok-com';
      else if (spec.string.test(tok)) cls = 'tok-str';
      else if (spec.number.test(tok)) cls = 'tok-num';
      else if (spec.tag && spec.tag.test(tok)) cls = 'tok-tag';
      const span = el('span', cls);
      span.textContent = tok;
      frag.appendChild(span);
      last = m.index + tok.length;
      if (re.lastIndex <= m.index) re.lastIndex = last;
    }
    if (last < text.length) {
      frag.appendChild(document.createTextNode(text.slice(last)));
    }
    return frag;
  }

  /* ---------------- Markdown preview ---------------- */

  const INLINE =
    /!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_]+)_/g;

  function resolveAsset(tab, src) {
    if (!src) return Promise.resolve(null);
    if (/^(https?:|data:|blob:)/i.test(src)) return Promise.resolve(src);
    if (!state.rootDir || !tab) return Promise.resolve(null);
    let clean = src.split('#')[0].split('?')[0];
    try {
      clean = decodeURIComponent(clean);
    } catch (_) {}
    if (!clean || clean.startsWith('/') || clean.startsWith('\\')) {
      return Promise.resolve(null);
    }
    const base = tab.path.split('/');
    base.pop();
    const parts = base.concat(clean.split('/'));
    const stack = [];
    for (const p of parts) {
      if (!p || p === '.') continue;
      if (p === '..') {
        if (stack.length) stack.pop();
        continue;
      }
      stack.push(p);
    }
    if (!stack.length) return Promise.resolve(null);
    const key = stack.join('/');
    if (state.assetCache.has(key)) return Promise.resolve(state.assetCache.get(key));
    return (async () => {
      try {
        let dir = state.rootDir;
        for (let i = 0; i < stack.length - 1; i++) {
          dir = await dir.getDirectoryHandle(stack[i]);
        }
        const handle = await dir.getFileHandle(stack[stack.length - 1]);
        const file = await handle.getFile();
        const url = URL.createObjectURL(file);
        state.assetCache.set(key, url);
        return url;
      } catch (_) {
        return null;
      }
    })();
  }

  function appendInline(parent, text, tab) {
    INLINE.lastIndex = 0;
    let last = 0;
    let m;
    while ((m = INLINE.exec(text))) {
      if (m.index > last) {
        parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      }
      if (m[1] !== undefined) {
        const alt = m[1];
        const src = m[2];
        const img = el('img');
        img.alt = alt;
        img.loading = 'lazy';
        parent.appendChild(img);
        resolveAsset(tab, src).then((url) => {
          if (url) {
            img.src = url;
          } else {
            img.remove();
            parent.appendChild(document.createTextNode(alt || src));
          }
        });
      } else if (m[3] !== undefined) {
        const label = m[3];
        const href = m[4];
        const a = el('a', null, label);
        a.href = '#';
        a.title = href;
        a.addEventListener('click', (e) => {
          e.preventDefault();
          if (/^https?:/i.test(href)) {
            try {
              window.open(href, '_blank', 'noopener');
            } catch (_) {}
          }
        });
        parent.appendChild(a);
      } else if (m[5] !== undefined) {
        parent.appendChild(el('code', null, m[5]));
      } else if (m[6] !== undefined) {
        parent.appendChild(el('strong', null, m[6]));
      } else if (m[7] !== undefined) {
        parent.appendChild(el('strong', null, m[7]));
      } else if (m[8] !== undefined) {
        parent.appendChild(el('em', null, m[8]));
      } else if (m[9] !== undefined) {
        parent.appendChild(el('em', null, m[9]));
      }
      last = m.index + m[0].length;
      if (INLINE.lastIndex <= m.index) INLINE.lastIndex = last;
    }
    if (last < text.length) {
      parent.appendChild(document.createTextNode(text.slice(last)));
    }
  }

  function splitTableRow(line) {
    let raw = line.trim();
    if (raw.startsWith('|')) raw = raw.slice(1);
    if (raw.endsWith('|')) raw = raw.slice(0, -1);
    return raw.split('|').map((c) => c.trim());
  }

  function renderPreview(tab) {
    const view = el('div', 'agy-ide-preview');
    ui.content.appendChild(view);
    const lines = String(tab.content || '').replace(/\r\n?/g, '\n').split('\n');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (/^\s*$/.test(line)) {
        i++;
        continue;
      }

      const fence = line.match(/^```([\w+-]*)\s*$/);
      if (fence) {
        const lang = fence[1] || '';
        const buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) {
          buf.push(lines[i]);
          i++;
        }
        if (i < lines.length) i++;
        const pre = el('pre');
        const code = el('code', null, buf.join('\n'));
        if (lang) code.dataset.lang = lang;
        pre.appendChild(code);
        view.appendChild(pre);
        continue;
      }

      const heading = line.match(/^(#{1,6})\s+(.*)$/);
      if (heading) {
        const h = el('h' + heading[1].length);
        appendInline(h, heading[2], tab);
        view.appendChild(h);
        i++;
        continue;
      }

      if (/^\s*([-*_])\s*(?:\1\s*){2,}$/.test(line)) {
        view.appendChild(el('hr'));
        i++;
        continue;
      }

      if (/^\s*>\s?/.test(line)) {
        const bq = el('blockquote');
        const buf = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          buf.push(lines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        appendInline(bq, buf.join(' '), tab);
        view.appendChild(bq);
        continue;
      }

      if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const list = el(ordered ? 'ol' : 'ul');
        while (i < lines.length) {
          const item = lines[i].match(/^\s*(?:[-*+]|\d+\.)\s+(.*)$/);
          if (!item) break;
          const li = el('li');
          appendInline(li, item[1], tab);
          list.appendChild(li);
          i++;
        }
        view.appendChild(list);
        continue;
      }

      if (
        line.indexOf('|') >= 0 &&
        i + 1 < lines.length &&
        /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])
      ) {
        const table = el('table');
        const thead = el('thead');
        const headRow = el('tr');
        for (const cell of splitTableRow(line)) {
          const th = el('th');
          appendInline(th, cell, tab);
          headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);
        const tbody = el('tbody');
        i += 2;
        while (i < lines.length && lines[i].indexOf('|') >= 0) {
          const tr = el('tr');
          for (const cell of splitTableRow(lines[i])) {
            const td = el('td');
            appendInline(td, cell, tab);
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
          i++;
        }
        table.appendChild(tbody);
        view.appendChild(table);
        continue;
      }

      const para = [line];
      i++;
      while (i < lines.length) {
        const next = lines[i];
        if (
          /^\s*$/.test(next) ||
          /^```/.test(next) ||
          /^#{1,6}\s/.test(next) ||
          /^\s*>/.test(next) ||
          /^\s*(?:[-*+]|\d+\.)\s+/.test(next)
        ) {
          break;
        }
        para.push(next);
        i++;
      }
      const p = el('p');
      appendInline(p, para.join(' '), tab);
      view.appendChild(p);
    }
  }

  /* ---------------- Status bar ---------------- */

  function fmtSize(n) {
    if (n == null || isNaN(n)) return '';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(1) + ' MB';
  }

  function langLabel(name) {
    const lang = langOf(name);
    if (lang === 'js') return extOf(name).toUpperCase();
    if (lang === 'py') return 'Python';
    if (lang === 'sh') return 'Shell';
    if (lang === 'json') return 'JSON';
    if (lang === 'css') return 'CSS';
    if (lang === 'html') return 'HTML';
    if (extOf(name) === 'md' || extOf(name) === 'markdown') return 'Markdown';
    return extOf(name).toUpperCase() || 'Text';
  }

  function setStatusMessage(message, isError) {
    state.message = message;
    state.messageIsError = !!isError;
    renderStatus();
    if (state._msgTimer) window.clearTimeout(state._msgTimer);
    state._msgTimer = window.setTimeout(() => {
      state.message = '';
      renderStatus();
    }, 2600);
  }

  function renderStatus() {
    if (!ui.status) return;
    ui.status.textContent = '';
    const tab = activeTab();
    const left = el('span', null, tab ? tab.path : t('ready'));
    left.style.overflow = 'hidden';
    left.style.textOverflow = 'ellipsis';
    ui.status.appendChild(left);

    const right = el('span', 'agy-status-right');
    if (tab) {
      right.appendChild(el('span', null, langLabel(tab.name)));
      if (tab.size) right.appendChild(el('span', null, fmtSize(tab.size)));
      if (tab.cursor) {
        right.appendChild(
          el('span', null, t('lineCol', { line: tab.cursor.line, col: tab.cursor.col }))
        );
      }
    }
    if (state.message) {
      const msg = el('span', 'agy-status-msg', state.message);
      if (state.messageIsError) msg.style.color = 'var(--error, #de5555)';
      right.appendChild(msg);
    }
    ui.status.appendChild(right);
  }

  /* ---------------- Footer ---------------- */

  function setFoot(text) {
    if (ui.foot) ui.foot.textContent = text;
  }

  /* ---------------- Keyboard ---------------- */

  function onKeyDown(e) {
    if (state.mode !== 'ide') return;
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.key === 's' || e.key === 'S') {
      const tab = activeTab();
      if (tab && (tab.kind === 'text' || tab.kind === 'markdown')) {
        e.preventDefault();
        e.stopPropagation();
        saveTab(tab);
      }
    }
  }

  /* ---------------- Boot ---------------- */

  function boot() {
    if (!document.body) return;
    createToggle();
    createOverlay();
    restoreWidths();
    let mode = 'agent';
    try {
      mode = localStorage.getItem(LS_MODE) || 'agent';
    } catch (_) {}
    setMode(mode === 'ide' ? 'ide' : 'agent', false);
    if (window.agyIdeHost && typeof window.agyIdeHost.onRunEvent === 'function') {
      try {
        window.agyIdeHost.onRunEvent(handleRunEvent);
      } catch (_) {}
    }
    syncAgentWorkspace(true);
    window.setInterval(() => {
      syncAgentWorkspace(false);
    }, 1500);
    window.addEventListener('resize', () => {
      clampWidths();
      if (state.mode === 'ide') updateTopOffset();
      schedulePreviewBounds();
    });
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('pointerdown', onResizerPointerDown, true);
    document.addEventListener('dblclick', onResizerDoubleClick, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
