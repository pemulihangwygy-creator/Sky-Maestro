// ============================================================
// SKY MAESTRO - Builds assets/SkyPixel.ttf from the bitmap
// font used by the canvas renderer, so HTML UI text shares the
// exact same pixel glyphs.
//   node tools/build-font.mjs
// ============================================================
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import { GLYPHS } from '../js/font.js';

const UPM = 1000;
const PX = 140; // size of one font pixel in font units
const ADV = 6 * PX; // 5 px glyph + 1 px gap

function glyphPath(rows) {
  const path = new opentype.Path();
  for (let row = 0; row < rows.length; row++) {
    const line = rows[row];
    for (let col = 0; col < line.length; col++) {
      if (line[col] !== '1') continue;
      const x0 = col * PX;
      const x1 = x0 + PX;
      const y0 = (rows.length - 1 - row) * PX; // bottom of the pixel
      const y1 = y0 + PX;
      path.moveTo(x0, y0);
      path.lineTo(x1, y0);
      path.lineTo(x1, y1);
      path.lineTo(x0, y1);
      path.closePath();
    }
  }
  return path;
}

const glyphs = [];

// .notdef first (required)
glyphs.push(new opentype.Glyph({
  name: '.notdef',
  unicode: 0,
  advanceWidth: ADV,
  path: new opentype.Path(),
}));

// Every character from the bitmap font
const entries = Object.entries(GLYPHS);
for (const [ch, rows] of entries) {
  const code = ch.codePointAt(0);
  glyphs.push(new opentype.Glyph({
    name: 'uni' + code.toString(16).toUpperCase().padStart(4, '0'),
    unicode: code,
    advanceWidth: ADV,
    path: glyphPath(rows),
  }));
}

// Space (explicit, in case it is missing from the map)
if (!(' ' in GLYPHS)) {
  glyphs.push(new opentype.Glyph({
    name: 'space', unicode: 32, advanceWidth: ADV, path: new opentype.Path(),
  }));
}

const font = new opentype.Font({
  familyName: 'SkyPixel',
  styleName: 'Regular',
  unitsPerEm: UPM,
  ascender: 7 * PX,
  descender: -PX,
  glyphs,
});

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, 'SkyPixel.ttf');
const buf = font.toArrayBuffer();
writeFileSync(outPath, Buffer.from(buf));

// Validate: re-parse what we just wrote
const reparsed = opentype.parse(buf);
if (!reparsed || !reparsed.charToGlyph('A')) {
  console.error('Font validation failed!');
  process.exit(1);
}
console.log(`Wrote ${outPath} (${buf.byteLength} bytes, ${glyphs.length} glyphs)`);
