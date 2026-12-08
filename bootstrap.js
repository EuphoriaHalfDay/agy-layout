// Antigravity Agent Layout - preload bootstrap
// Loaded from the patched dist/preload.js inside resources/app.asar.
// Runs in every BrowserWindow; only activates on the local hub page.

const { webFrame, contextBridge } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const http = require('http');

const BASE = __dirname;
const LOG = path.join(BASE, 'layout.log');

function log(...args) {
  try {
    if (fs.existsSync(LOG) && fs.statSync(LOG).size > 2 * 1024 * 1024) {
      fs.writeFileSync(LOG, '');
    }
    fs.appendFileSync(LOG, `[${new Date().toISOString()}] ${args.join(' ')}\n`);
  } catch (_) {}
}

function isHubPage() {
  try {
    return location.protocol === 'https:' && location.hostname === '127.0.0.1';
  } catch (_) {
    return false;
  }
}

/* ---------------- Host file system API (for ide.js) ---------------- */

function uriToPath(uri) {
  try {
    let p = decodeURIComponent(String(uri).replace(/^file:\/\//i, ''));
    if (/^\/[a-zA-Z]:/.test(p)) p = p.slice(1);
    return path.resolve(p);
  } catch (_) {
    return '';
  }
}

// Read ~/.gemini/config/projects/*.json and return { id, name, folders[] }.
function readProjects() {
  const dir = path.join(os.homedir(), '.gemini', 'config', 'projects');
  const out = [];
  let files = [];
  try {
    files = fs.readdirSync(dir);
  } catch (_) {
    return out;
  }
  for (const file of files) {
    if (!/\.json$/i.test(file)) continue;
    try {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const json = JSON.parse(raw);
      const resources =
        (json.projectResources && json.projectResources.resources) || [];
      const folders = resources
        .map((item) => item && item.folderUri)
        .filter(Boolean)
        .map(uriToPath)
        .filter(Boolean);
      out.push({
        id: json.id || file.replace(/\.json$/i, ''),
        name: json.name || '',
        folders
      });
    } catch (_) {}
  }
  return out;
}

function listDir(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).map((item) => ({
    name: item.name,
    kind: item.isDirectory() ? 'directory' : 'file'
  }));
}

function stat(target) {
  const s = fs.statSync(target);
  return {
    size: s.size,
    mtimeMs: s.mtimeMs,
    isDirectory: s.isDirectory(),
    isFile: s.isFile()
  };
}

function readBase64(target) {
  return fs.readFileSync(target).toString('base64');
}

function readText(target) {
  return fs.readFileSync(target, 'utf8');
}

function writeText(target, text) {
  fs.writeFileSync(target, String(text), 'utf8');
  return true;
}

/* ---------------- HTML preview server ---------------- */

const PREVIEW_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.bmp': 'image/bmp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.wasm': 'application/wasm'
};

let previewServer = null;
let previewPort = 0;
let previewRoot = '';

function previewMime(file) {
  return PREVIEW_MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
}

function ensurePreviewServer() {
  return new Promise((resolve) => {
    if (previewServer && previewPort) {
      resolve(previewPort);
      return;
    }
    previewServer = http.createServer((req, res) => {
      try {
        let rel = decodeURIComponent(String(req.url || '/').split('?')[0]);
        if (rel === '/') rel = '/index.html';
        let target = path.resolve(previewRoot, '.' + rel);
        const root = path.resolve(previewRoot);
        if (target !== root && !target.startsWith(root + path.sep)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
          target = path.join(target, 'index.html');
        }
        const data = fs.readFileSync(target);
        res.writeHead(200, {
          'Content-Type': previewMime(target),
          'Cache-Control': 'no-store'
        });
        res.end(data);
      } catch (_) {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    previewServer.on('error', () => resolve(0));
    previewServer.listen(0, '127.0.0.1', () => {
      previewPort = previewServer.address().port;
      resolve(previewPort);
    });
  });
}

async function previewUrl(filePath) {
  const abs = path.resolve(String(filePath || ''));
  if (!abs || !fs.existsSync(abs)) {
    return { ok: false, error: 'file not found' };
  }
  previewRoot = path.dirname(abs);
  const port = await ensurePreviewServer();
  if (!port) return { ok: false, error: 'preview server unavailable' };
  return {
    ok: true,
    url: 'http://127.0.0.1:' + port + '/' + encodeURIComponent(path.basename(abs))
  };
}

/* ---------------- Run support (child_process) ---------------- */

const running = new Map();
const commandCache = new Map();
let runListener = null;

// Resolve bare command names (node, python, bash...) through PATH once.
function resolveCommand(command) {
  if (!command || /[\\/]/.test(command) || /\.exe$/i.test(command)) return command;
  if (commandCache.has(command)) return commandCache.get(command);
  try {
    const out = execFileSync('where.exe', [command], {
      encoding: 'utf8',
      windowsHide: true
    });
    const hit = out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => /\.exe$/i.test(line) && fs.existsSync(line));
    if (hit) {
      commandCache.set(command, hit);
      return hit;
    }
  } catch (_) {}
  return command;
}

function onRunEvent(callback) {
  runListener = typeof callback === 'function' ? callback : null;
  return true;
}

function emitRun(payload) {
  if (!runListener) return;
  try {
    runListener(payload);
  } catch (_) {}
}

function runStart(spec) {
  const id = String((spec && spec.id) || '');
  const command = String((spec && spec.command) || '');
  if (!id || !command) return { ok: false, error: 'invalid command' };
  if (running.has(id)) return { ok: false, error: 'already running' };
  const args = Array.isArray(spec.args) ? spec.args.map((a) => String(a)) : [];
  const env = Object.assign({}, process.env, {
    PYTHONIOENCODING: 'utf-8',
    PYTHONUNBUFFERED: '1'
  });
  let child;
  try {
    child = spawn(resolveCommand(command), args, {
      cwd: spec.cwd || undefined,
      env,
      windowsHide: true
    });
  } catch (e) {
    return { ok: false, error: e && e.message ? e.message : String(e) };
  }
  running.set(id, child);
  if (child.stdout) {
    child.stdout.on('data', (data) => emitRun({ id, type: 'stdout', text: data.toString() }));
  }
  if (child.stderr) {
    child.stderr.on('data', (data) => emitRun({ id, type: 'stderr', text: data.toString() }));
  }
  child.on('error', (e) => {
    running.delete(id);
    emitRun({ id, type: 'error', text: e && e.message ? e.message : String(e) });
  });
  child.on('close', (code, signal) => {
    running.delete(id);
    emitRun({ id, type: 'exit', code, signal });
  });
  return { ok: true, pid: child.pid };
}

function runInput(id, text) {
  const child = running.get(String(id));
  if (!child || !child.stdin) return false;
  try {
    child.stdin.write(String(text) + '\n');
    return true;
  } catch (_) {
    return false;
  }
}

function runStop(id) {
  const child = running.get(String(id));
  if (!child) return false;
  try {
    child.kill();
  } catch (_) {}
  running.delete(String(id));
  return true;
}

window.addEventListener('beforeunload', () => {
  for (const child of running.values()) {
    try {
      child.kill();
    } catch (_) {}
  }
  if (previewServer) {
    try {
      previewServer.close();
    } catch (_) {}
  }
});

let hostExposed = false;

function exposeHostApi() {
  if (hostExposed) return;
  try {
    contextBridge.exposeInMainWorld('agyIdeHost', {
      readProjects,
      listDir,
      stat,
      readBase64,
      readText,
      writeText,
      runStart,
      runInput,
      runStop,
      onRunEvent,
      previewUrl,
      homeDir: () => os.homedir()
    });
    hostExposed = true;
  } catch (e) {
    log('expose host api:', e && e.message);
  }
}

function inject() {
  if (!isHubPage()) return;
  if (document.documentElement.dataset.agyLayoutInjected === '1') return;
  document.documentElement.dataset.agyLayoutInjected = '1';
  log('inject on', location.href);

  // Keep the original Antigravity Agent UI intact. Only the IDE overlay is
  // loaded; IDE mode layout is fully controlled by ide.css / ide.js.
  exposeHostApi();

  try {
    const ideCss = fs.readFileSync(path.join(BASE, 'ide.css'), 'utf8');
    const ideJs = fs.readFileSync(path.join(BASE, 'ide.js'), 'utf8');
    webFrame.insertCSS(ideCss);
    webFrame.executeJavaScript(ideJs).catch((e) => log('execute ide.js:', e && e.message));
    log('ide assets', ideCss.length, ideJs.length);
  } catch (e) {
    log('inject ide assets:', e && e.message);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => setTimeout(inject, 300));
} else {
  setTimeout(inject, 300);
}
window.addEventListener('load', () => setTimeout(inject, 300));
