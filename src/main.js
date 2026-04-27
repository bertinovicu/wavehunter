'use strict';
/**
 * BertinoWaveHunter v1.7 — Main Process
 * Level 4: macOS layout fix + real audio IPC + standalone HTML
 */

const { app, BrowserWindow, ipcMain, dialog, shell,
        Menu, nativeTheme, globalShortcut, nativeImage } = require('electron');
const path = require('path');
const fs   = require('fs');
const os   = require('os');

// ── Logger ─────────────────────────────────────────────────────────────────
let log;
try {
  log = require('electron-log');
  const logDir = path.join(app.getPath('userData'), 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  log.transports.file.resolvePathFn = () => path.join(logDir, 'main.log');
  log.transports.file.level   = 'debug';
  log.transports.file.maxSize = 5 * 1024 * 1024;
  log.transports.console.level = process.env.NODE_ENV === 'development' ? 'debug' : 'warn';
} catch {
  log = { info: console.log, warn: console.warn, error: console.error, debug: console.debug };
}

log.info('═══════════════════════════════════════════');
log.info(` BertinoWaveHunter v${app.getVersion()}`);
log.info(` Level 9 — Tags + resizable waveform`);
log.info(` ${process.platform} ${process.arch} · Electron ${process.versions.electron}`);
log.info('═══════════════════════════════════════════');

// ── Settings ───────────────────────────────────────────────────────────────
const SETTINGS_PATH = path.join(app.getPath('userData'), 'settings.json');
const DEFAULT = {
  lastPath: '', theme: 'dark', volume: 80, gain: 100,
  windowBounds: { width: 1400, height: 860 },
  recentPaths: [], sortCol: 'name', sortDir: 1, plWidth: 300,
  filterExts: ['wav','aif','aiff','mp3','flac','ogg','m4a','opus','caf','w64','mid','midi'],
  banques: [],
};
let settings = { ...DEFAULT };

function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_PATH))
      settings = { ...DEFAULT, ...JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')) };
  } catch (e) { log.warn('Settings load failed:', e.message); }
}
function saveSettings() {
  try { fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2)); }
  catch (e) { log.warn('Settings save failed:', e.message); }
}

// ── Window ─────────────────────────────────────────────────────────────────
let mainWindow = null;
let isQuitting = false;

function createWindow() {
  const { width, height, x, y } = settings.windowBounds;
  mainWindow = new BrowserWindow({
    width:  Math.max(960, width  || 1400),
    height: Math.max(640, height || 860),
    x: x || undefined, y: y || undefined,
    minWidth: 960, minHeight: 640,
    titleBarStyle:        'hiddenInset',
    trafficLightPosition: { x: 16, y: 14 },
    vibrancy:             'under-window',
    visualEffectState:    'active',
    backgroundColor:      '#111214',
    webPreferences: {
      nodeIntegration:  false,
      contextIsolation: true,
      sandbox:          false,
      preload: path.join(__dirname, 'preload.js'),
      spellcheck: false,
    },
    show: false,
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (process.env.NODE_ENV === 'development')
      mainWindow.webContents.openDevTools({ mode: 'detach' });
    log.info('Window shown');
  });

  let bt;
  const saveBounds = () => {
    clearTimeout(bt);
    bt = setTimeout(() => {
      if (mainWindow && !mainWindow.isMaximized())
        settings.windowBounds = mainWindow.getBounds(), saveSettings();
    }, 500);
  };
  mainWindow.on('resize', saveBounds);
  mainWindow.on('move',   saveBounds);
  mainWindow.on('close',  e => { if (!isQuitting) { e.preventDefault(); mainWindow.hide(); } });
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.webContents.on('render-process-gone', (_, d) => log.error('Renderer gone:', d.reason));
}

// ── Menu ───────────────────────────────────────────────────────────────────
function buildMenu() {
  const isMac = process.platform === 'darwin';
  const send = (ch, ...args) => mainWindow?.webContents.send(ch, ...args);
  const banques = settings.banques || [];
  const banquesSubmenu = [
    ...(banques.length === 0
      ? [{ label: '(Aucun dossier scanné)', enabled: false }]
      : banques.map(p => {
          const parts = p.replace(/\\/g, '/').split('/').filter(Boolean);
          const label = parts.slice(-2).join('/') || p;
          return { label, click: () => send('load-banque', p) };
        })
    ),
    { type: 'separator' },
    { label: 'Effacer la liste', enabled: banques.length > 0,
      click: () => { settings.banques = []; saveSettings(); buildMenu(); } },
  ];
  const template = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { label: 'Preferences…', accelerator: 'Cmd+,', click: () => send('open-prefs') },
        { type: 'separator' },
        { role: 'services' }, { type: 'separator' },
        { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' },
        { type: 'separator' }, { role: 'quit' },
      ],
    }] : []),
    {
      label: 'File',
      submenu: [
        { label: 'Open Folder…',   accelerator: 'CmdOrCtrl+O',       click: openFolderDialog },
        { label: 'Refresh',        accelerator: 'CmdOrCtrl+R',       click: () => send('do-refresh') },
        { type: 'separator' },
        { label: 'Export Playlist (CSV)', accelerator: 'CmdOrCtrl+Shift+E', click: () => send('export-csv') },
        { label: 'Export Playlist (TXT)',                              click: () => send('export-txt') },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Playback',
      submenu: [
        { label: 'Play / Pause', accelerator: 'Space',  click: () => send('transport-play') },
        { label: 'Stop',         accelerator: 'Escape', click: () => send('transport-stop') },
        { label: 'Previous',     accelerator: 'Left',   click: () => send('transport-prev') },
        { label: 'Next',         accelerator: 'Right',  click: () => send('transport-next') },
        { type: 'separator' },
        { label: 'Toggle Loop',  accelerator: 'L',      click: () => send('transport-loop') },
      ],
    },
    {
      label: 'View',
      submenu: [
        { label: 'Toggle Disk Panel', accelerator: 'CmdOrCtrl+D',       click: () => send('toggle-disk') },
        { label: 'Toggle Dark Mode',  accelerator: 'CmdOrCtrl+Shift+D', click: () => send('toggle-theme') },
        { type: 'separator' },
        { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { label: 'Developer Tools', accelerator: 'CmdOrCtrl+Alt+I',
          click: () => mainWindow?.webContents.openDevTools() },
      ],
    },
    {
      label: 'Banques',
      submenu: banquesSubmenu,
    },
    {
      label: 'Tags',
      submenu: [
        { label: 'Manage Tags…',       accelerator: 'CmdOrCtrl+T',        click: () => send('open-tag-manager') },
        { type: 'separator' },
        { label: 'Sort A → Z',                                             click: () => send('tag-sort-az') },
        { label: 'Sort Z → A',                                             click: () => send('tag-sort-za') },
        { label: 'Sort by Usage (desc)',                                    click: () => send('tag-sort-usage') },
        { type: 'separator' },
        { label: 'Clear All Tags…',                                        click: () => send('tag-clear-all') },
      ],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Open Log Folder', click: () => shell.openPath(path.join(app.getPath('userData'), 'logs')) },
        { label: 'User Data Folder', click: () => shell.openPath(app.getPath('userData')) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ── IPC handlers ───────────────────────────────────────────────────────────
async function openFolderDialog(event) {
  const caller = BrowserWindow.fromWebContents(event.sender) || mainWindow;
  if (!caller) return;
  const r = await dialog.showOpenDialog(caller, {
    title: 'Select Audio Library Folder', properties: ['openDirectory'],
  });
  if (!r.canceled && r.filePaths[0]) {
    const p = r.filePaths[0];
    event.sender.send('folder-selected', p);
    addRecent(p);
  }
}
ipcMain.handle('open-folder', openFolderDialog);

ipcMain.handle('read-directory', async (_, dirPath) => {
  log.info('Scan (recursive):', dirPath);
  try {
    const EXTS = new Set([...(settings.filterExts || DEFAULT.filterExts), 'mid', 'midi']);
    const files = [];
    function walk(dir) {
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        if (e.name.startsWith('.')) continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { walk(full); continue; }
        if (!e.isFile()) continue;
        const ext = path.extname(e.name).slice(1).toLowerCase();
        if (!EXTS.has(ext)) continue;
        try {
          const st = fs.statSync(full);
          files.push({
            name: path.basename(e.name, path.extname(e.name)),
            ext, size: st.size, path: dir,
            full, folder: path.relative(dirPath, dir) || path.basename(dirPath),
            mtime: st.mtimeMs, dur: 0, sr: 0, bpc: 0, ch: 0,
          });
        } catch {}
      }
    }
    walk(dirPath);
    log.info(`Found ${files.length} files (recursive)`);
    return { ok: true, files, path: dirPath };
  } catch (e) {
    log.error('Scan error:', e.message);
    return { ok: false, error: e.message, files: [] };
  }
});

ipcMain.handle('get-volumes', async () => {
  const vols = [];
  try {
    if (fs.existsSync('/Volumes')) {
      const entries = fs.readdirSync('/Volumes', { withFileTypes: true });
      for (const e of entries) {
        if (e.isDirectory() || e.isSymbolicLink())
          vols.push({ label: e.name, path: path.join('/Volumes', e.name), type: 'volume' });
      }
    }
  } catch {}
  const home = os.homedir();
  const common = [
    { label: 'Home',      path: home,                        type: 'home'   },
    { label: 'Desktop',   path: path.join(home, 'Desktop'),  type: 'folder' },
    { label: 'Music',     path: path.join(home, 'Music'),    type: 'music'  },
    { label: 'Downloads', path: path.join(home,'Downloads'), type: 'folder' },
    { label: 'Documents', path: path.join(home,'Documents'), type: 'folder' },
  ].filter(x => fs.existsSync(x.path));
  return { volumes: vols, common };
});

ipcMain.handle('get-subdirs', async (_, dirPath) => {
  try {
    return fs.readdirSync(dirPath, { withFileTypes: true })
      .filter(e => (e.isDirectory() || e.isSymbolicLink()) && !e.name.startsWith('.'))
      .map(e => ({ label: e.name, path: path.join(dirPath, e.name), type: 'folder' }))
      .sort((a, b) => a.label.localeCompare(b.label));
  } catch { return []; }
});

ipcMain.handle('get-metadata', async (_, filePath) => {
  try {
    const mm = require('music-metadata');
    const meta = await mm.parseFile(filePath, { duration: true });
    return {
      dur:     meta.format.duration         || 0,
      sr:      meta.format.sampleRate       || 0,
      bpc:     meta.format.bitsPerSample    || 0,
      ch:      meta.format.numberOfChannels || 0,
      bitrate: meta.format.bitrate          || 0,
      codec:   meta.format.codec            || '',
    };
  } catch { return { dur: 0, sr: 0, bpc: 0, ch: 0, bitrate: 0, codec: '' }; }
});

ipcMain.handle('reveal-in-finder', (_, p) => shell.showItemInFolder(p));

ipcMain.handle('get-settings',  ()    => settings);
ipcMain.handle('save-settings', (_, s) => { settings = { ...settings, ...s }; saveSettings(); return true; });

ipcMain.handle('add-banque', (_, p) => {
  if (!settings.banques) settings.banques = [];
  settings.banques = [p, ...settings.banques.filter(b => b !== p)].slice(0, 20);
  saveSettings();
  buildMenu();
  return settings.banques;
});

ipcMain.handle('clear-banques', () => {
  settings.banques = [];
  saveSettings();
  buildMenu();
  return [];
});

ipcMain.handle('get-app-info', () => ({
  version: app.getVersion(), name: app.getName(),
  userData: app.getPath('userData'),
  logPath: path.join(app.getPath('userData'), 'logs', 'main.log'),
  platform: process.platform, arch: process.arch,
  node: process.versions.node, electron: process.versions.electron,
}));

ipcMain.handle('export-playlist', async (_, { content, format }) => {
  if (!mainWindow) return false;
  const ext = format === 'csv' ? 'csv' : 'txt';
  const r = await dialog.showSaveDialog(mainWindow, {
    defaultPath: `bertinovic-playlist.${ext}`,
    filters: [{ name: format.toUpperCase(), extensions: [ext] }],
  });
  if (r.canceled) return false;
  fs.writeFileSync(r.filePath, content, 'utf8');
  log.info('Exported to', r.filePath);
  shell.showItemInFolder(r.filePath);
  return r.filePath;
});

ipcMain.handle('open-external', (_, url) => shell.openExternal(url));

// ── Wave cache ──────────────────────────────────────────────────────────────
let WAVE_CACHE_DIR = null;
function getWaveCacheDir() {
  if (!WAVE_CACHE_DIR) {
    WAVE_CACHE_DIR = path.join(app.getPath('userData'), 'waveform-cache');
    fs.mkdirSync(WAVE_CACHE_DIR, { recursive: true });
  }
  return WAVE_CACHE_DIR;
}

ipcMain.handle('read-wave-cache', (_, key) => {
  try {
    const p = path.join(getWaveCacheDir(), key + '.bin');
    if (!fs.existsSync(p)) return null;
    return new Uint8Array(fs.readFileSync(p));
  } catch { return null; }
});

ipcMain.handle('write-wave-cache', (_, key, data) => {
  try { fs.writeFileSync(path.join(getWaveCacheDir(), key + '.bin'), Buffer.from(data)); }
  catch { /* ignore */ }
});

// ── DAW drag & drop ──────────────────────────────────────────────────────────
let dragIcon = null;
function getDragIcon() {
  if (dragIcon) return dragIcon;
  try {
    const p = path.join(__dirname, '..', 'assets', 'icon.icns');
    dragIcon = fs.existsSync(p)
      ? nativeImage.createFromPath(p).resize({ width: 32, height: 32 })
      : nativeImage.createEmpty();
  } catch { dragIcon = nativeImage.createEmpty(); }
  return dragIcon;
}

ipcMain.on('start-drag', (event, filePath) => {
  try {
    event.sender.startDrag({ file: filePath, icon: getDragIcon() });
    log.info('startDrag:', path.basename(filePath));
  } catch (e) { log.warn('startDrag failed:', e.message); }
});

// ── Metadata cache (JSON, in-memory Map + persisted file) ───────────────────
const META_CACHE_PATH = () => path.join(app.getPath('userData'), 'meta-cache.json');
let metaCache = null;   // Map: "path:mtime" → {dur,sr,bpc,ch,bitrate,codec}
let metaDirty = false;
let metaFlushTimer = null;

function loadMetaCache() {
  if (metaCache) return;
  metaCache = new Map();
  try {
    const raw = fs.readFileSync(META_CACHE_PATH(), 'utf8');
    const obj = JSON.parse(raw);
    for (const [k, v] of Object.entries(obj)) metaCache.set(k, v);
    log.info(`Meta cache loaded: ${metaCache.size} entries`);
  } catch { log.info('Meta cache: fresh start'); }
}

function flushMetaCache() {
  if (!metaDirty || !metaCache) return;
  try {
    const obj = Object.fromEntries(metaCache);
    fs.writeFileSync(META_CACHE_PATH(), JSON.stringify(obj));
    metaDirty = false;
  } catch (e) { log.warn('Meta cache flush failed:', e.message); }
}

function scheduleFlush() {
  clearTimeout(metaFlushTimer);
  metaFlushTimer = setTimeout(flushMetaCache, 2000);
}

ipcMain.handle('db-get-files', (_, entries) => {
  loadMetaCache();
  return entries.map(e => {
    const hit = metaCache.get(e.path + ':' + e.mtime);
    return hit || null;
  });
});

ipcMain.handle('db-upsert-files', (_, rows) => {
  loadMetaCache();
  for (const r of rows)
    metaCache.set(r.path + ':' + r.mtime, {
      dur: r.dur, sr: r.sr, bpc: r.bpc, ch: r.ch,
      bitrate: r.bitrate || 0, codec: r.codec || '',
    });
  metaDirty = true;
  scheduleFlush();
});

// ── Tags (path → string[]) ──────────────────────────────────────────────────
const TAGS_PATH = () => path.join(app.getPath('userData'), 'tags.json');
let tagsData = null;
function loadTagsData() {
  if (tagsData) return;
  tagsData = {};
  try { tagsData = JSON.parse(fs.readFileSync(TAGS_PATH(), 'utf8')); } catch {}
}
ipcMain.handle('get-tags', () => { loadTagsData(); return tagsData; });
ipcMain.handle('set-tag', (_, filePath, tags) => {
  loadTagsData();
  if (tags && tags.length) tagsData[filePath] = tags; else delete tagsData[filePath];
  try { fs.writeFileSync(TAGS_PATH(), JSON.stringify(tagsData)); }
  catch (e) { log.warn('Tags save:', e.message); }
  return true;
});

// ── Window grow for transport expansion ────────────────────────────────────
ipcMain.handle('grow-window', (_, extraPx) => {
  if (!mainWindow) return;
  const b = mainWindow.getBounds();
  mainWindow.setSize(b.width, Math.max(640, b.height + Math.round(extraPx)), true);
});

// ── MIDI window ────────────────────────────────────────────────────────────
ipcMain.on('open-midi-window', () => {
  const mw = new BrowserWindow({
    width: 1200, height: 800,
    minWidth: 900, minHeight: 600,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 14 },
    vibrancy: 'under-window',
    visualEffectState: 'active',
    backgroundColor: '#110d02',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      preload: path.join(__dirname, 'preload.js'),
      spellcheck: false,
    },
    show: false,
  });
  mw.loadFile(path.join(__dirname, 'index.html'), { query: { midi: '1' } });
  mw.once('ready-to-show', () => { mw.show(); log.info('MIDI window shown'); });
  mw.webContents.on('render-process-gone', (_, d) => log.error('MIDI renderer gone:', d.reason));
});

nativeTheme.on('updated', () => {
  mainWindow?.webContents.send('system-theme-changed', { dark: nativeTheme.shouldUseDarkColors });
});

function addRecent(p) {
  settings.recentPaths = [p, ...settings.recentPaths.filter(r => r !== p)].slice(0, 12);
  saveSettings();
}

// ── Lifecycle ──────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  loadSettings();
  buildMenu();
  createWindow();
  nativeTheme.themeSource = settings.theme === 'light' ? 'light' : 'dark';
  globalShortcut.register('CmdOrCtrl+Shift+B', () => {
    if (mainWindow?.isVisible()) mainWindow.hide(); else mainWindow?.show();
  });
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else mainWindow?.show();
  });
  log.info('App ready');
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { isQuitting = true; saveSettings(); flushMetaCache(); globalShortcut.unregisterAll(); });
process.on('uncaughtException',  e => log.error('Uncaught:', e));
process.on('unhandledRejection', r => log.error('Rejection:', r));
