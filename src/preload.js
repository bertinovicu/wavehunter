'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('BAB', {
  // Filesystem
  openFolder:     ()    => ipcRenderer.invoke('open-folder'),
  readDirectory:  (p)   => ipcRenderer.invoke('read-directory', p),
  getVolumes:     ()    => ipcRenderer.invoke('get-volumes'),
  getSubdirs:     (p)   => ipcRenderer.invoke('get-subdirs', p),
  getMetadata:    (f)   => ipcRenderer.invoke('get-metadata', f),
  dbGetFiles:     (e)   => ipcRenderer.invoke('db-get-files', e),
  dbUpsertFiles:  (r)   => ipcRenderer.invoke('db-upsert-files', r),
  readWaveCache:  (key)       => ipcRenderer.invoke('read-wave-cache', key),
  writeWaveCache: (key, data) => ipcRenderer.invoke('write-wave-cache', key, data),
  startDrag:      (p)   => ipcRenderer.send('start-drag', p),
  getTags:        ()    => ipcRenderer.invoke('get-tags'),
  setTag:         (p, tags) => ipcRenderer.invoke('set-tag', p, tags),
  growWindow:     (px)  => ipcRenderer.invoke('grow-window', px),
  openMidiWindow: ()    => ipcRenderer.send('open-midi-window'),
  revealInFinder: (f)   => ipcRenderer.invoke('reveal-in-finder', f),
  exportPlaylist: (d)   => ipcRenderer.invoke('export-playlist', d),
  // Banques (dossiers scannés)
  addBanque:      (p)   => ipcRenderer.invoke('add-banque', p),
  clearBanques:   ()    => ipcRenderer.invoke('clear-banques'),
  // Settings
  getSettings:    ()    => ipcRenderer.invoke('get-settings'),
  saveSettings:   (s)   => ipcRenderer.invoke('save-settings', s),
  // App info
  getAppInfo:     ()    => ipcRenderer.invoke('get-app-info'),
  // External
  openExternal:   (url) => ipcRenderer.invoke('open-external', url),
  // Main → Renderer events
  on: (channel, cb) => {
    const VALID = [
      'folder-selected','do-refresh','open-prefs','toggle-disk',
      'export-csv','export-txt','transport-play','transport-stop',
      'transport-prev','transport-next','transport-loop',
      'toggle-theme','system-theme-changed','show-about',
      'open-tag-manager','tag-sort-az','tag-sort-za','tag-sort-usage','tag-clear-all',
      'load-banque',
    ];
    if (!VALID.includes(channel)) return;
    const fn = (_, ...args) => cb(...args);
    ipcRenderer.on(channel, fn);
    return () => ipcRenderer.removeListener(channel, fn);
  },
});
