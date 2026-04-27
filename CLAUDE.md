# BertinoWaveHunter — CLAUDE.md
# Lu automatiquement à chaque `claude` dans ce dossier.

## Projet
Audio sample browser professionnel macOS (Electron 32).
Version actuelle : v1.8.0 — Level 8.

## Règles absolues — NE JAMAIS VIOLER

1. DOM patching — JAMAIS `innerHTML` sur `.row` ou `.pl-item` existants.
2. IPC sécurisé — `contextIsolation:true`, `nodeIntegration:false`. Tout via preload.js.
3. Waveforms via `requestAnimationFrame` — jamais synchrone.
4. Couleurs via CSS variables. Jamais de hex hardcodé dynamique.
5. Fonts — IBM Plex Mono (labels), IBM Plex Sans (UI).
6. Header — `padding-left: var(--tl-offset)` (78px) pour les traffic lights macOS.

## Architecture
- `src/main.js`     → IPC, filesystem, wave cache, logs, menu
- `src/preload.js`  → bridge sécurisé `window.BAB.*`
- `src/index.html`  → UI complète (aussi copié dans standalone/)
- `standalone/`     → version HTML autonome (même fichier)

## Lecture audio (Level 4+)
Hiérarchie dans `playFile()` :
  1. fetch('file://'+path) → decodeAudioData → AudioBufferSourceNode (RÉEL)
  2. Fallback oscillateur si decode échoue ou mode démo

## Waveforms (Level 5)
Pipeline après loadPath :
  1. mkWave (placeholder pseudo-aléatoire) → rendu immédiat
  2. startWaveformBatch : queue de tous les fichiers, 3 workers concurrents
  3. Par fichier : bufferCache → disk cache (userData/waveform-cache/) → fetch+decode
  4. Peak extraction via blob Worker (off main thread)
  5. applyWave : update canvas + transport si fichier sélectionné
  Cache key : djb2(path+mtime) + size → {key}.bin (Float32Array binaire)

## Build
- macOS .dmg : `npm run dist:dmg` (sur Mac) → universel Intel + Apple Silicon ✓
- Windows : `npm run build:win` (unpacked, output → dist-new/) ou `npm run dist:win` (NSIS) ✓
- Note Windows : si `dist/` est verrouillé, utiliser `--config.directories.output=dist-new`
- Workflow Mac : copier sans node_modules → `npm install` → `npm run dist:dmg`

## Splash screen
- `#splash` overlay z-index:10000 — barres animées + nom + version
- Version injectée dynamiquement via `getAppInfo()` IPC
- `hideSplash()` appelée 1800ms après `init()` — fade .5s puis `display:none`

## Metadata cache (Level 6)
- `userData/meta-cache.json` : Map en mémoire, flush débounced 2s + on quit
- IPC : `db-get-files(entries)` → hits immédiats | `db-upsert-files(rows)` → écriture
- Clé : `"path:mtime"` — mtime stale = miss automatique
- Phase 1 (cache hit) : metadata instantanée sur toutes les lignes connues
- Phase 2 (cache miss) : music-metadata séquentiel → écriture cache

## DAW drag & drop (Level 7)
- DAW cible principal : **Pro Tools** (macOS, NSFilenamesPboardType)
- `ipcMain.on('start-drag')` → `event.sender.startDrag({ file, icon })`
- Icône : `assets/icon.icns` resizé 32×32 (singleton lazy), fallback `nativeImage.createEmpty()`
- Renderer dragstart : `text/uri-list` = `file://` + encodeURI(path) pour compatibilité DAW
- + `window.BAB.startDrag(f.full)` pour pasteboard natif macOS
- Internal drag (→ playlist) préservé : coexiste avec native startDrag
- `.sp-bar` : `transform-origin: center bottom` (pulse depuis la base)

## Convention de version
- Chaque build livré = version unique incrémentale (ex: 1.7.0 → 1.7.1 → 1.8.0)
- Bumper `package.json` AVANT chaque build Mac/Win
- Format Level = v1.{Level}.0, patches = v1.{Level}.{patch}

## Seek précis (Level 8) ✓ DONE
- `playFile(i, startAt=0)` — offset passé directement, jamais resetté à 0
- Seek sur `tw-bar` : `playFile(S.sel, seekTo)` si playing, sinon update display
- Pause/resume : `playFile(S.sel, S.off)` pour reprendre à la bonne position
- `src.start(actx.currentTime, S.off)` — Web Audio API offset précis

## Prochaine priorité (P3 Level 9)
Folder watch : chokidar — file-added/file-removed events → patch DOM sans reload.
