/**
 * BertinoWaveHunter — icon generator
 * Renders a waveform SVG → 512×512 PNG → assets/icon.png
 */
const sharp = require('sharp');
const path  = require('path');

const SIZE = 512;
const BG   = '#0e0f12';
const ACC  = '#4af0a8';
const DIM  = '#1e3d30';

// Waveform bars: [x_center_ratio, height_ratio]
// Symmetric, centred at 0.5
const bars = [
  [.12, .18], [.18, .30], [.24, .52], [.30, .75], [.36, .55],
  [.42, .88], [.50, 1.0], [.58, .88],
  [.64, .55], [.70, .75], [.76, .52], [.82, .30], [.88, .18],
];

const BW  = 18;   // bar width px
const GAP = 4;    // gap between bars
const MAXH = 340; // max bar height px
const CY   = SIZE / 2;
const R    = 6;   // bar border-radius

function roundedRect(x, y, w, h, r) {
  return `M${x+r},${y} h${w-2*r} a${r},${r} 0 0 1 ${r},${r}
          v${h-2*r} a${r},${r} 0 0 1 -${r},${r}
          h-${w-2*r} a${r},${r} 0 0 1 -${r},-${r}
          v-${h-2*r} a${r},${r} 0 0 1 ${r},-${r} Z`;
}

const paths = bars.map(([xr, hr]) => {
  const bh = Math.round(hr * MAXH);
  const cx = Math.round(xr * SIZE);
  const x  = cx - BW / 2;
  const y  = CY - bh / 2;
  return roundedRect(x, y, BW, bh, R);
});

// Glow blur duplicate (dimmer, wider)
const glowPaths = bars.map(([xr, hr]) => {
  const bh = Math.round(hr * MAXH * 1.05);
  const cx = Math.round(xr * SIZE);
  const x  = cx - (BW + 6) / 2;
  const y  = CY - bh / 2;
  return roundedRect(x, y, BW + 6, bh, R + 2);
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <defs>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%"   stop-color="${ACC}" stop-opacity="1"/>
      <stop offset="100%" stop-color="${ACC}" stop-opacity=".55"/>
    </linearGradient>
    <clipPath id="clip">
      <rect width="${SIZE}" height="${SIZE}" rx="112"/>
    </clipPath>
  </defs>

  <!-- Background -->
  <rect width="${SIZE}" height="${SIZE}" rx="112" fill="${BG}"/>

  <!-- Glow layer -->
  <g clip-path="url(#clip)" filter="url(#glow)" opacity=".35">
    ${glowPaths.map(d => `<path d="${d}" fill="${ACC}"/>`).join('\n    ')}
  </g>

  <!-- Main bars -->
  <g clip-path="url(#clip)">
    ${paths.map(d => `<path d="${d}" fill="url(#grad)"/>`).join('\n    ')}
  </g>

  <!-- Subtle center line -->
  <line x1="40" y1="${CY}" x2="${SIZE-40}" y2="${CY}" stroke="${ACC}" stroke-opacity=".12" stroke-width="1"/>
</svg>`;

(async () => {
  const outPath = path.join(__dirname, 'assets', 'icon.png');
  await sharp(Buffer.from(svg)).png().toFile(outPath);
  console.log('Icon written →', outPath);
})();
