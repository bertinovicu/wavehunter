/**
 * Generates assets/icon.icns from assets/icon.png
 * Uses the ICNS binary format with PNG chunks (macOS 10.7+)
 */
const sharp = require('sharp');
const fs    = require('fs');
const path  = require('path');

const src = path.join(__dirname, 'assets', 'icon.png');
const out = path.join(__dirname, 'assets', 'icon.icns');

// ICNS OSType codes for PNG data
const sizes = [
  { size: 16,   type: 'icp4' },
  { size: 32,   type: 'icp5' },
  { size: 64,   type: 'icp6' },
  { size: 128,  type: 'ic07' },
  { size: 256,  type: 'ic08' },
  { size: 512,  type: 'ic09' },
  { size: 1024, type: 'ic10' },
  { size: 32,   type: 'ic11' }, // @2x of 16
  { size: 64,   type: 'ic12' }, // @2x of 32
  { size: 256,  type: 'ic13' }, // @2x of 128
  { size: 512,  type: 'ic14' }, // @2x of 256
];

async function buildIcns() {
  const chunks = await Promise.all(
    sizes.map(async ({ size, type }) => {
      const png = await sharp(src).resize(size, size).png().toBuffer();
      const typeBytes = Buffer.from(type, 'ascii');
      const lenBuf    = Buffer.alloc(4);
      lenBuf.writeUInt32BE(8 + png.length); // 4 type + 4 length + data
      return Buffer.concat([typeBytes, lenBuf, png]);
    })
  );

  const body      = Buffer.concat(chunks);
  const totalLen  = 4 + 4 + body.length; // magic + size + body
  const header    = Buffer.alloc(8);
  header.write('icns', 0, 'ascii');
  header.writeUInt32BE(totalLen, 4);

  fs.writeFileSync(out, Buffer.concat([header, body]));
  console.log(`icon.icns written → ${out}`);
}

buildIcns().catch(e => { console.error(e); process.exit(1); });
