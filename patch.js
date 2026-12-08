/*
 * Antigravity Agent Layout - asar patcher
 * Adds one guarded require() to dist/preload.js inside resources/app.asar.
 * Everything else lives outside the asar in this folder.
 *
 * Usage:
 *   node patch.js install
 *   node patch.js repair
 *   node patch.js uninstall
 *   node patch.js status
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const asar = require('@electron/asar');

const PLUGIN_VERSION = require('./package.json').version;
const PLUGIN_DIR = __dirname;
const APP_PATH =
  process.env.AGY_APP_PATH ||
  path.join(
    process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
    'Programs',
    'antigravity'
  );
const RESOURCES = path.join(APP_PATH, 'resources');
const ASAR = path.join(RESOURCES, 'app.asar');
const BACKUP_DIR = path.join(PLUGIN_DIR, 'backup');
const STATE = path.join(PLUGIN_DIR, 'state.json');
const MARK_START = '/* AGY_LAYOUT_START */';
const MARK_END = '/* AGY_LAYOUT_END */';
const BOOTSTRAP = path.join(PLUGIN_DIR, 'bootstrap.js').replace(/\\/g, '/');

function log(...args) {
  const line = `[${new Date().toISOString()}] ${args.join(' ')}`;
  console.log(line);
  try {
    fs.mkdirSync(PLUGIN_DIR, { recursive: true });
    fs.appendFileSync(path.join(PLUGIN_DIR, 'patch.log'), line + '\n');
  } catch (_) {}
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function assertFiles() {
  for (const f of ['bootstrap.js', 'ide.css', 'ide.js', 'patch.js']) {
    if (!fs.existsSync(path.join(PLUGIN_DIR, f))) fail(`Missing plugin file: ${f}`);
  }
  if (!fs.existsSync(ASAR)) fail(`app.asar not found: ${ASAR}`);
}

function isRunning() {
  if (process.env.AGY_SKIP_RUNNING_CHECK === '1') return false;
  try {
    const out = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Antigravity.exe', '/NH'], {
      encoding: 'utf8',
      windowsHide: true
    });
    return /Antigravity\.exe/i.test(out);
  } catch (_) {
    return false;
  }
}

function appVersion() {
  try {
    const raw = asar.extractFile(ASAR, 'package.json').toString('utf8');
    return JSON.parse(raw).version || 'unknown';
  } catch (_) {
    return 'unknown';
  }
}

function preloadHasMarker() {
  try {
    const raw = asar.extractFile(ASAR, 'dist/preload.js').toString('utf8');
    return raw.includes(MARK_START);
  } catch (_) {
    return false;
  }
}

function block() {
  return `\n${MARK_START}\ntry { require(${JSON.stringify(BOOTSTRAP)}); } catch (e) {}\n${MARK_END}\n`;
}

function stripBlock(text) {
  return text.replace(/\n?\/\* AGY_LAYOUT_START \*\/[\s\S]*?\/\* AGY_LAYOUT_END \*\/\n?/g, '');
}

function utilsHasSandboxOff() {
  try {
    const raw = asar.extractFile(ASAR, 'dist/utils.js').toString('utf8');
    return /webPreferences:\s*\{\s*sandbox:\s*false,\s*nodeIntegration:\s*false/.test(raw);
  } catch (_) {
    return false;
  }
}

function patchUtils(text) {
  if (/webPreferences:\s*\{\s*sandbox:\s*false,\s*nodeIntegration:\s*false/.test(text)) return text;
  return text.replace(
    /(webPreferences:\s*\{\s*)nodeIntegration:\s*false,/,
    '$1sandbox: false,\n            nodeIntegration: false,'
  );
}

function unpatchUtils(text) {
  return text.replace(
    /(webPreferences:\s*\{\s*)sandbox:\s*false,\s*nodeIntegration:\s*false,/,
    '$1nodeIntegration: false,'
  );
}

function writeState(version, patched, action) {
  const state = {
    plugin: PLUGIN_VERSION,
    appVersion: version,
    patched,
    action,
    appPath: APP_PATH,
    updatedAt: new Date().toISOString()
  };
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2), 'utf8');
}

function backupAsar(version) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const backup = path.join(BACKUP_DIR, `app.asar.${version}.bak`);
  if (!fs.existsSync(backup)) {
    fs.copyFileSync(ASAR, backup);
    log('Backed up app.asar ->', backup);
  }
  return backup;
}

async function repack(transformPreload, transformUtils) {
  const version = appVersion();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-asar-src-'));
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-asar-out-'));
  const outAsar = path.join(outDir, 'app.asar');
  try {
    asar.extractAll(ASAR, tmp);
    const preloadPath = path.join(tmp, 'dist', 'preload.js');
    const utilsPath = path.join(tmp, 'dist', 'utils.js');
    if (!fs.existsSync(preloadPath)) throw new Error('dist/preload.js not found in app.asar');
    if (!fs.existsSync(utilsPath)) throw new Error('dist/utils.js not found in app.asar');
    const before = fs.readFileSync(preloadPath, 'utf8');
    const utilsBefore = fs.readFileSync(utilsPath, 'utf8');
    const after = transformPreload(before);
    const utilsAfter = transformUtils(utilsBefore);
    if (after === before && utilsAfter === utilsBefore) {
      log('preload.js / utils.js unchanged, skipping repack');
      return false;
    }
    if (after !== before) fs.writeFileSync(preloadPath, after, 'utf8');
    if (utilsAfter !== utilsBefore) fs.writeFileSync(utilsPath, utilsAfter, 'utf8');
    await asar.createPackageWithOptions(tmp, outAsar, {
      unpack: 'node_modules/chrome-devtools-mcp/**'
    });
    fs.copyFileSync(outAsar, ASAR);

    const newUnpacked = outAsar + '.unpacked';
    const oldUnpacked = path.join(RESOURCES, 'app.asar.unpacked');
    if (fs.existsSync(newUnpacked)) {
      const unpackBackup = path.join(BACKUP_DIR, `app.asar.unpacked.${version}.bak`);
      if (fs.existsSync(oldUnpacked) && !fs.existsSync(unpackBackup)) {
        fs.cpSync(oldUnpacked, unpackBackup, { recursive: true });
        log('Backed up app.asar.unpacked ->', unpackBackup);
      }
      fs.rmSync(oldUnpacked, { recursive: true, force: true });
      fs.cpSync(newUnpacked, oldUnpacked, { recursive: true });
    }
    log('app.asar repacked');
    return true;
  } finally {
    for (const dir of [tmp, outDir]) {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch (e) {
        log('Failed to clean temp dir (ignored):', dir, e && e.message);
      }
    }
  }
}

async function install() {
  assertFiles();
  if (isRunning()) fail('Antigravity is running. Quit it completely before installing.');
  const version = appVersion();
  if (preloadHasMarker() && utilsHasSandboxOff()) {
    writeState(version, true, 'install-noop');
    log('Patch already applied, nothing to do. Version:', version);
    return;
  }
  backupAsar(version);
  await repack(
    (text) => (text.includes(MARK_START) ? text : text + block()),
    patchUtils
  );
  writeState(version, true, 'install');
  log('Install complete. Start Antigravity. Version:', version);
}

async function repair() {
  assertFiles();
  if (isRunning()) fail('Antigravity is running. Quit it completely before repairing.');
  const version = appVersion();
  if (preloadHasMarker() && utilsHasSandboxOff()) {
    writeState(version, true, 'repair-noop');
    log('Patch is intact, nothing to repair. Version:', version);
    return;
  }
  backupAsar(version);
  await repack(
    (text) => (text.includes(MARK_START) ? text : text + block()),
    patchUtils
  );
  writeState(version, true, 'repair');
  log('Repair complete. Version:', version);
}

async function uninstall() {
  assertFiles();
  if (isRunning()) fail('Antigravity is running. Quit it completely before uninstalling.');
  const version = appVersion();
  if (!preloadHasMarker() && !utilsHasSandboxOff()) {
    writeState(version, false, 'uninstall-noop');
    log('No patch found, nothing to remove.');
    return;
  }
  await repack(stripBlock, unpatchUtils);
  writeState(version, false, 'uninstall');
  log('Restored preload.js / utils.js. Plugin files are kept; delete this folder manually.');
}

function status() {
  const version = appVersion();
  const preloadPatched = preloadHasMarker();
  const sandboxOff = utilsHasSandboxOff();
  console.log(JSON.stringify({
    plugin: PLUGIN_VERSION,
    appPath: APP_PATH,
    appVersion: version,
    running: isRunning(),
    preloadPatched,
    sandboxOff,
    bootstrap: BOOTSTRAP
  }, null, 2));
}

(async () => {
  const cmd = process.argv[2] || 'status';
  try {
    if (cmd === 'install') await install();
    else if (cmd === 'repair') await repair();
    else if (cmd === 'uninstall') await uninstall();
    else if (cmd === 'status') status();
    else fail(`Unknown command: ${cmd}`);
  } catch (e) {
    fail(e && e.stack ? e.stack : String(e));
  }
})();
