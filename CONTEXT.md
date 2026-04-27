# BertinoWaveHunter — CONTEXT.md
# Package Level 9 · v1.9.0
# Généré depuis la session de design Claude.ai

## Identité
- Nom      : BertinoWaveHunter
- Version  : 1.9.0
- Level    : 9 — Tags + waveform bars + folder fix
- Stack    : Electron 32, HTML/CSS/JS, Web Audio API, contextBridge IPC
- OS cible : macOS Tahoe (15+), universel Intel + Apple Silicon
- Dist     : .dmg via electron-builder

---

## Historique complet des features

### Level 1 — Base
- Chemin local/réseau, listing formats audio, waveforms mint
- Transport complet : ⏮ ▶/⏸ ■ ⏭ · Loop · ±5s · seek · Vol · Gain
- Titre centré, bouton dark/light, fenêtre redimensionnable

### Level 2 — Secondaire
- Taille fichier, bouton ▶ par ligne, durée/SR/bit depth/canaux
- Reveal in Finder, REFRESH, export CSV, tri colonnes, stats bar

### Level 3 — Navigateur + Playlist
- Bouton FOLDER : panneau rétractable, arborescence /Volumes + raccourcis
  - Expandable : sous-dossiers réels via get-subdirs IPC
- Playlist (droite, redimensionnable) : drag & drop, réorganisation D&D
  - Lecture séquentielle, PLAY ALL, export TXT/CSV modal
- DOM patching différentiel sur les deux listes

### Level 4 — Layout fix + audio réel
- CORRECTIF : padding-left header = 78px (--tl-offset) pour les traffic lights macOS
  Les boutons FOLDER/BROWSE/REFRESH ne se superposent plus aux boutons de fenêtre
- CORRECTIF : lecture audio réelle via `fetch('file://'+path) → decodeAudioData`
  - AudioBufferSourceNode branché sur master GainNode
  - Waveform mise à jour depuis les vraies données PCM (waveFromBuffer)
  - Durée réelle lue depuis AudioBuffer.duration
  - Indicateur "PCM" / "decode err" / "demo" dans le transport
  - Fallback oscillateur si decode échoue ou mode browser
- Fichier standalone HTML exporté à chaque level
  `standalone/BertinoWaveHunter_v1.4_standalone.html`
  — identique à src/index.html, utilisable directement dans un navigateur

### Level 5 — Waveforms PCM en Worker thread
- Background waveform batch après chaque loadPath (concurrence=3)
- Blob Worker pour extraction peak/RMS (off main thread)
- Disk cache : userData/waveform-cache/{djb2key}.bin (Float32Array binaire)
  - Cache hit : lecture instantanée sans re-decode
  - Cache miss : fetch+decodeAudioData+workerPeaks → écriture cache
- Indicateur de progression "WAVES x/y" dans la stats bar
- AudioBuffers décodes temporaires (pas mis en bufferCache) → empreinte mémoire stable
- IPC : read-wave-cache / write-wave-cache
- Version : 1.5.0
- Build .dmg universel (Intel + Apple Silicon) confirmé ✓
- Build Windows arm64 unpacked confirmé ✓ (npm run build:win)
- Splash screen : waveform animée + nom + version, fade 1.8s ✓

---

## Décisions de design — IMMUABLES

### Traffic lights macOS (fix Level 4)
```css
#hdr { padding-left: var(--tl-offset); /* 78px */ }
/* --tl-offset: 78px dans :root */
/* Traffic lights hiddenInset = x:16, largeur ~52px → marge 78px */
```
Cette valeur couvre les boutons macOS sur tous les écrans (Retina compris).
NE PAS réduire ce padding dans les prochains levels.

### Lecture audio (Level 4)
```js
// Hiérarchie dans playFile(i) :
// 1. IS (Electron) && f.full → fetch('file://'+f.full) → decodeAudioData → play
// 2. Fallback → oscillateur synthétisé (démo / erreur decode)
// Cache : S.bufferCache[filePath] → AudioBuffer (évite re-decode)
// Waveform réelle : waveFromBuffer(buf, 80) → Float32Array normalisé
```

### Stabilité DOM
- DOM patching différentiel : `existMap[id]` → update ou créer
- JAMAIS `innerHTML` sur `.row` ou `.pl-item` existants
- `requestAnimationFrame` pour toutes les waveforms
- `ResizeObserver` sur tw-box et list-wrap

### Palette dark mode
```
--acc:#4af0a8  --acc-d:#2a9966  --acc-g:rgba(74,240,168,0.12)
--wave:#7de8c4  --wd:#4af0a8
--bg:#111214  --bg-row:#1c1d22  --bg-h:#141518
--t:#e8eaf0  --t2:#8a8ea8  --t3:#555870
--amb:#f0a84a  --red:#f04a4a
--pl:#14151a  --pl-h:#1a1b22
```

### Palette light mode
```
--wave:#2a8f6a  --wd:#1a6e50
--bg:#edeef2  --bg-row:#ffffff  --t:#1a1d2e
--pl:#e8e9f0  --pl-h:#dfe0ea
```

### Typo
```
--mono : 'IBM Plex Mono', monospace
--sans : 'IBM Plex Sans', -apple-system, sans-serif
```

### Icône
- Dossier + waveform mint, SVG source dans session Claude.ai
- `iconutil -c icns AppIcon.iconset -o assets/icon.icns`

### Convention package par Level
```
BertinoWaveHunter_v1.{N}_Level{N}.zip
├── src/              ← code Electron
├── standalone/       ← HTML autonome (même index.html)
├── CLAUDE.md         ← instructions permanentes Claude Code
├── CONTEXT.md        ← ce fichier, historique cumulatif
├── build.sh          ← script installation
└── package.json      ← version = 1.{N}.0
```

---

## État du code v1.5

### Fonctionnel
- Lecture audio PCM réelle (fetch file:// → decodeAudioData) ✓
- Waveform depuis données PCM réelles (waveFromBuffer) ✓
- Background waveform batch avec blob Worker (Level 5) ✓
- Disk cache waveforms : userData/waveform-cache/{key}.bin ✓
- Indicateur de progression "WAVES x/y" dans la stats bar ✓
- Layout header corrigé (traffic lights) ✓
- Architecture IPC complète (scan, volumes, subdirs, metadata, reveal, export, wave cache) ✓
- DOM patching différentiel sur file list + playlist ✓
- Drag & drop fichiers → playlist + réorganisation interne ✓
- Resize panel horizontal ✓
- Export CSV/TXT avec dialog natif ✓
- Standalone HTML ✓

### Level 6 — JSON metadata cache
- `userData/meta-cache.json` : Map JS en mémoire, clé = `"path:mtime"`
- Phase 1 : `db-get-files` → lookup Map O(1) par fichier → metadata instantanée
- Phase 2 : music-metadata pour les misses → `db-upsert-files` → écriture débounced 2s
- Flush sur quit (`before-quit`) pour éviter pertes
- Zéro dépendance native → fonctionne Windows + macOS sans compilation
- Version : 1.6.0
- Build .dmg universel confirmé ✓
- Build Windows arm64 confirmé ✓

### Level 7 — DAW drag & drop
- `ipcMain.on('start-drag')` → `event.sender.startDrag({ file, icon })`
- Icône drag : `assets/icon.icns` resizé 32×32 (lazy, singleton), fallback empty
- Renderer `bindRow` : dragstart appelle `window.BAB.startDrag(f.full)` si IS && full
- Coexistence HTML5 drag (→ playlist interne) + native OS drag (→ DAWs/Finder)
- DAW cible : Pro Tools (macOS NSFilenamesPboardType) + Logic, Ableton, Reaper, Finder
- dataTransfer : `text/uri-list` = `file://`+encodeURI(path) pour compat HTML5 DAW
- Splash fix : `.sp-bar` `transform-origin:center bottom` → pulse depuis la base
- Version : 1.7.0

### Level 8 — Seek précis
- `playFile(i, startAt=0)` : offset injecté proprement, `S.off=startAt` au lieu de `S.off=0`
- Seek waveform bar : `playFile(S.sel, seekTo)` si playing, update visuel seul si paused
- Pause/resume : `playFile(S.sel, S.off)` → reprend exactement là où on avait pausé
- Web Audio : `src.start(actx.currentTime, S.off)` — précision sample-accurate
- Version : 1.8.0

### Level 9 — Tags + waveform bars + folder fix (VERSION ACTUELLE)
- **TAG column** : colonne dédiée dans la liste (grid 7 colonnes)
- **Editable tags** : clic sur cellule → input inline → sauvegarde `userData/tags.json` via IPC
- **Tag filter chips** : barre de chips sous la search — clic = filtre actif, ✕ = reset
- `S.tags = {}` (path→string[]), `S.tagFilter = null`
- IPC : `get-tags` / `set-tag(path, tags[])` / `grow-window(px)`
- **drawWave** : bars rectangulaires (slot×0.68, symétrique vertical) — même rendu partout
- **Transport resize** : max 240px, `grow-window` IPC appelle `mainWindow.setSize`
- **Folder collapse fix** : suppression récursive des descendants via querySelectorAll + data-parent
- Version : 1.9.0

### Simulé / À améliorer
- Waveforms en mode démo : pseudo-aléatoire (real = PCM en Electron)
- Arborescence disques en mode démo : statique

### UI — Splash screen
- `#splash` : overlay fixe z-index:10000, fond #111214
- 13 barres `.sp-bar` animées (keyframe sp-pulse, delays décalés)
- Nom centré IBM Plex Mono + version via `getAppInfo()` IPC
- `hideSplash()` : classe `.fade` (opacity 0, transition .5s) → `.gone` (display:none)
- Déclenché 1800ms après `init()`

---

## Roadmap v1.6+

### P0 — Waveforms PCM en Worker thread ✓ DONE (Level 5)
### P1 — Métadonnées batch + JSON cache ✓ DONE (Level 6)
### P5 — Drag & Drop vers DAWs ✓ DONE (Level 7)
```
Blob Worker (off main thread) + disk cache Float32Array binaire
Concurrence=3, indicateur WAVES x/y, IPC read/write-wave-cache
```

### P1 — Métadonnées batch + SQLite cache
```
better-sqlite3 : userData/library.db
Table : files(path, name, ext, size, mtime, dur, sr, bpc, ch, scanned_at)
Scan optimisé : skip si mtime unchanged
```

### P2 — Seek précis sur AudioBuffer ✓ DONE (Level 8)

### P3 — Surveillance dossier (chokidar)
```
IPC events : file-added, file-removed → patch DOM sans reload
```

### P4 — BPM + Key detection
```
Essentia.js (wasm) pour BPM et tonalité musicale
Colonnes supplémentaires dans la liste
```

### P5 — Drag & Drop vers DAWs
```
electron.shell.startDrag + MIME type par DAW cible
Logic Pro, Ableton Live, Reaper
```

---

## Fichiers de référence pour Claude Code

| Fichier | Utiliser pour… |
|---------|----------------|
| `src/main.js` | IPC handlers, filesystem, menu |
| `src/preload.js` | Exposer nouvelles APIs |
| `src/index.html` | UI, CSS, JS renderer — source de vérité |
| `standalone/BertinoWaveHunter_v1.5_standalone.html` | Version navigateur |
| `package.json` | Dépendances, config build |
| `CLAUDE.md` | Règles absolues (toujours lire en premier) |

---

## Commandes

```bash
npm start              # Dev
npm run dev            # Dev + DevTools
npm run dist:dmg       # .dmg universel (macOS uniquement)
npm run build:win      # Windows arm64 unpacked (depuis Windows)
npm run dist:win       # Windows installer NSIS (depuis Windows)
./build.sh             # Script complet
```

Logs : ~/Library/Application Support/BertinoWaveHunter/logs/main.log
