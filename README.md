# ◆ BertinovicAudioBrowser v1.4 — Level 4

macOS layout fix + real audio playback + standalone HTML

---

## Installation

```bash
chmod +x build.sh && ./build.sh
```

---

## Corrections Level 4

**Traffic lights macOS** — Les boutons FOLDER/BROWSE/REFRESH sont maintenant
décalés de 78px à gauche, libérant la zone des boutons de fenêtre macOS.
Variable CSS `--tl-offset: 78px` dans `:root`.

**Lecture audio réelle** — `playFile()` utilise désormais :
1. `fetch('file://'+path)` → `decodeAudioData` → `AudioBufferSourceNode`
2. La waveform est générée depuis les vraies données PCM
3. Fallback oscillateur si le décode échoue ou en mode browser
4. Indicateur dans le transport : `PCM` / `decode err` / `demo`

**Standalone HTML** — `standalone/BertinovicAudioBrowser_v1.4_standalone.html`
Copie identique de `src/index.html`, utilisable directement dans un navigateur
(mode démo avec données synthétiques).

---

## Fichiers

```
BAB_v1_Level4/
├── src/
│   ├── main.js       ← Electron main + IPC
│   ├── preload.js    ← window.BAB.* bridge
│   └── index.html    ← UI complète (source de vérité)
├── standalone/
│   └── BertinovicAudioBrowser_v1.4_standalone.html
├── CLAUDE.md         ← instructions Claude Code (auto-chargé)
├── CONTEXT.md        ← contexte cumulatif de session
├── build.sh
└── package.json      ← version 1.4.0
```

---

## Claude Code

```bash
cd BAB_v1_Level4
claude
# CLAUDE.md chargé automatiquement
# Pour le contexte complet : "Lis CONTEXT.md"
```

---

## Raccourcis

| Touche | Action |
|--------|--------|
| Space | Play / Pause |
| Enter | Ajouter à playlist + lire |
| ↑↓ | Naviguer |
| L | Loop |
| Esc | Stop |
| ⌘D | Toggle disk panel |
| ⌘O | Ouvrir dossier |
| ⌘R | Refresh |
| ⌘⇧E | Export CSV |

---

*Level 4 · v1.4.0 · Electron 32 · macOS Tahoe*
