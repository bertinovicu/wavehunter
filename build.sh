#!/usr/bin/env bash
# BertinovicAudioBrowser v1.4 — Level 4
# chmod +x build.sh && ./build.sh
set -e
R='\033[0;31m';G='\033[0;32m';Y='\033[1;33m';B='\033[0;34m';C='\033[0;36m';M='\033[0;35m';W='\033[1;37m';N='\033[0m';BOLD='\033[1m'
echo -e "\n${M}${BOLD}  ◆  BertinovicAudioBrowser v1.4 — Level 4${N}"
echo -e "${M}     macOS Layout Fix + Real Audio Playback${N}"
echo -e "${M}─────────────────────────────────────────────${N}\n"
[[ "$OSTYPE" != "darwin"* ]] && echo -e "${R}✗ macOS uniquement${N}" && exit 1
command -v node &>/dev/null || { command -v brew &>/dev/null && brew install node || exit 1; }
echo -e "  ${C}→${N} macOS $(sw_vers -productVersion) · $(uname -m) · Node $(node --version)"
echo -e "\n${B}${BOLD}[1/5]${N} npm install…"
npm install --legacy-peer-deps --loglevel warn
echo -e "  ${G}✓${N} Dépendances"
echo -e "\n${B}${BOLD}[2/5]${N} Assets…"
mkdir -p assets standalone
# Standalone HTML
cp src/index.html standalone/BertinovicAudioBrowser_v1.4_standalone.html
echo -e "  ${G}✓${N} Standalone HTML copié"
# DMG background
if [[ ! -f assets/dmg-background.png ]]; then
  python3 -c "
import struct,zlib
W,H=560,380
def c(t,d):
  b=struct.pack('>I',len(d))+t+d
  return b+struct.pack('>I',zlib.crc32(b[4:])&0xffffffff)
raw=[]
for y in range(H):
  row=b'\x00'
  for x in range(W):
    r=int(17+(x/W)*8);g=int(18+(y/H)*8);bv=int(22+(x+y)/(W+H)*12)
    row+=bytes([r,g,bv])
  raw.append(row)
data=zlib.compress(b''.join(raw))
with open('assets/dmg-background.png','wb') as f:
  f.write(b'\x89PNG\r\n\x1a\n')
  f.write(c(b'IHDR',struct.pack('>IIBBBBB',W,H,8,2,0,0,0)))
  f.write(c(b'IDAT',data))
  f.write(c(b'IEND',b''))
" 2>/dev/null && echo -e "  ${G}✓${N} DMG background" || echo -e "  ${Y}⚠${N}  DMG background ignoré"
fi
[[ ! -f assets/icon.icns ]] && echo -e "  ${Y}⚠${N}  icon.icns absent — exporter le SVG de la session Claude.ai"
echo -e "\n${B}${BOLD}[3/5]${N} Build Electron…"
set +e
npx electron-builder --mac dmg --universal 2>&1 | grep -E "(Building|Packaging|Writing|✓|error|Error|Done)" | head -40
BUILD_EXIT=$?
set -e
[[ $BUILD_EXIT -ne 0 ]] && { [[ "$(uname -m)" == "arm64" ]] && A="--arm64" || A="--x64"; npx electron-builder --mac dmg $A 2>&1 | grep -E "(✓|error|Error)" | head -20; }
echo -e "\n${B}${BOLD}[4/5]${N} Artefacts…"
DMG=$(find dist -name "*.dmg" -maxdepth 3 2>/dev/null | head -1)
APP=$(find dist -name "*.app" -maxdepth 3 2>/dev/null | head -1)
[[ -z "$DMG" && -z "$APP" ]] && echo -e "${R}✗ Aucun artefact${N}" && exit 1
[[ -n "$DMG" ]] && echo -e "  ${G}✓${N} DMG : $DMG  ($(du -sh "$DMG" 2>/dev/null | cut -f1))"
[[ -n "$APP" ]] && echo -e "  ${G}✓${N} APP : $APP"
echo -e "\n${B}${BOLD}[5/5]${N} Installation"
if [[ -n "$DMG" ]]; then
  read -rp "$(echo -e "${Y}Ouvrir le DMG ? [O/n] ${N}")" O; [[ "${O,,}" != "n" ]] && open "$DMG"
elif [[ -n "$APP" ]]; then
  read -rp "$(echo -e "${Y}Copier dans /Applications ? [O/n] ${N}")" O
  if [[ "${O,,}" != "n" ]]; then
    rm -rf "/Applications/BertinovicAudioBrowser.app"
    cp -r "$APP" "/Applications/"
    read -rp "$(echo -e "${Y}Lancer ? [O/n] ${N}")" L; [[ "${L,,}" != "n" ]] && open "/Applications/BertinovicAudioBrowser.app"
  fi
fi
echo -e "\n${M}════════════════════════════════════════════${N}"
echo -e "${G}${BOLD}  BertinovicAudioBrowser v1.4 — Level 4 ✓  ${N}"
echo -e "${M}════════════════════════════════════════════${N}"
echo -e "\n  ${C}Standalone:${N}  standalone/BertinovicAudioBrowser_v1.4_standalone.html"
echo -e "  ${C}Dev:${N}         npm start"
echo -e "  ${C}DMG:${N}         npm run dist:dmg\n"
