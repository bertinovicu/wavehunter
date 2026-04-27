/**
 * Converts assets/icon.png → assets/icon.ico (multi-size)
 */
const sharp = require('sharp');
const fs    = require('fs');
const path  = require('path');

const src = path.join(__dirname, 'assets', 'icon.png');
const out = path.join(__dirname, 'assets', 'icon.ico');

const sizes = [16, 32, 48, 64, 128, 256];

// ICO format: header + directory + image data (BMP or PNG chunks)
// We use PNG chunks (supported by Windows Vista+)

async function buildIco() {
  const images = await Promise.all(
    sizes.map(s => sharp(src).resize(s, s).png().toBuffer())
  );

  const n = images.length;
  const headerSize  = 6;
  const dirEntrySize = 16;
  const dirSize     = n * dirEntrySize;
  const dataOffset  = headerSize + dirSize;

  // Calculate total size
  let total = dataOffset;
  for (const buf of images) total += buf.length;

  const ico = Buffer.alloc(total);

  // ICONDIR header
  ico.writeUInt16LE(0,    0); // reserved
  ico.writeUInt16LE(1,    2); // type = 1 (ICO)
  ico.writeUInt16LE(n,    4); // count

  let dirPos  = headerSize;
  let dataPos = dataOffset;

  for (let i = 0; i < n; i++) {
    const s   = sizes[i];
    const buf = images[i];
    const w   = s === 256 ? 0 : s; // 0 means 256 in ICO spec
    const h   = s === 256 ? 0 : s;

    ico.writeUInt8(w,            dirPos + 0);
    ico.writeUInt8(h,            dirPos + 1);
    ico.writeUInt8(0,            dirPos + 2); // color count
    ico.writeUInt8(0,            dirPos + 3); // reserved
    ico.writeUInt16LE(1,         dirPos + 4); // planes
    ico.writeUInt16LE(32,        dirPos + 6); // bit count
    ico.writeUInt32LE(buf.length, dirPos + 8);
    ico.writeUInt32LE(dataPos,   dirPos + 12);

    buf.copy(ico, dataPos);
    dataPos += buf.length;
    dirPos  += dirEntrySize;
  }

  fs.writeFileSync(out, ico);
  console.log(`icon.ico written (${sizes.join(', ')}px) → ${out}`);
}

buildIco().catch(e => { console.error(e); process.exit(1); });
