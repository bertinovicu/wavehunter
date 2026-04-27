#!/usr/bin/env node
/**
 * generate-assets.js — creates placeholder icons for electron-builder.
 * Replace with real artwork before App Store / notarization.
 */
'use strict';
const fs   = require('fs');
const path = require('path');
const zlib = require('zlib');

const ASSETS = path.join(__dirname, 'assets');
fs.mkdirSync(ASSETS, { recursive: true });

// ── CRC32 for PNG ────────────────────────────────────────────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type, 'ascii');
  const d = Buffer.isBuffer(data) ? data : Buffer.from(data);
  const len = Buffer.alloc(4); len.writeUInt32BE(d.length, 0);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, d])), 0);
  return Buffer.concat([len, t, d, crc]);
}

// ── Build PNG (solid colour, RGB, deflate via zlib) ──────────────────────────
function makePNG(w, h, r, g, b) {
  const sig = Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8]=8; ihdr[9]=2; // 8-bit RGB
  // raw scanlines
  const raw = Buffer.alloc((1 + w * 3) * h);
  for (let y = 0; y < h; y++) {
    const base = y * (1 + w * 3);
    raw[base] = 0; // filter None
    for (let x = 0; x < w; x++) { raw[base+1+x*3]=r; raw[base+2+x*3]=g; raw[base+3+x*3]=b; }
  }
  const idat = zlib.deflateSync(raw, { level: 1 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ── assets/icon.png  512×512 dark green ─────────────────────────────────────
fs.writeFileSync(path.join(ASSETS,'icon.png'), makePNG(512,512,0x0d,0x1f,0x12));
console.log('✓ assets/icon.png  (512×512)');

// ── assets/dmg-background.png  560×380 near-black ───────────────────────────
fs.writeFileSync(path.join(ASSETS,'dmg-background.png'), makePNG(560,380,0x0f,0x0f,0x14));
console.log('✓ assets/dmg-background.png  (560×380)');

// ── assets/icon.ico  (16 / 32 / 48 / 256 PNG-in-ICO) ────────────────────────
function u16(v) { const b=Buffer.alloc(2); b.writeUInt16LE(v,0); return b; }
function u32(v) { const b=Buffer.alloc(4); b.writeUInt32LE(v,0); return b; }
const sizes = [16, 32, 48, 256];
const frames = sizes.map(s => makePNG(s, s, 0x00, 0xcc, 0x66));
let offset = 6 + sizes.length * 16;
const entries = frames.map((f, i) => {
  const e = Buffer.concat([
    Buffer.from([sizes[i] === 256 ? 0 : sizes[i], sizes[i] === 256 ? 0 : sizes[i], 0, 0]),
    u16(1), u16(32), u32(f.length), u32(offset)
  ]);
  offset += f.length;
  return e;
});
fs.writeFileSync(path.join(ASSETS,'icon.ico'),
  Buffer.concat([Buffer.from([0,0,1,0]), u16(sizes.length), ...entries, ...frames]));
console.log('✓ assets/icon.ico  (16/32/48/256)');

// ── assets/icon.icns  stub (Mac build script regenerates via sips+iconutil) ──
// Minimal valid icns: just the magic + size header pointing to ic07 (128×128 PNG)
// Real .icns built on Mac — this stub satisfies rsync & git.
const png128 = makePNG(128,128,0x00,0xcc,0x66);
const ic07type = Buffer.from('ic07');
const ic07size = Buffer.alloc(4); ic07size.writeUInt32BE(8 + png128.length, 0);
const magic = Buffer.from('icns');
const totalSize = Buffer.alloc(4); totalSize.writeUInt32BE(8 + 8 + png128.length, 0);
fs.writeFileSync(path.join(ASSETS,'icon.icns'),
  Buffer.concat([magic, totalSize, ic07type, ic07size, png128]));
console.log('✓ assets/icon.icns  (128px stub — Mac build regenerates full set)');

console.log('\nAll placeholder assets created. Replace with real artwork for release.');
