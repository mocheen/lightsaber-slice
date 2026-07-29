import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const SIZES = [16, 48, 128] as const;
const PUBLIC_DIR = resolve(import.meta.dirname, '..', 'public');

const svgBuffer = readFileSync(resolve(PUBLIC_DIR, 'icon.svg'));

async function generate() {
  for (const size of SIZES) {
    await sharp(svgBuffer)
      .resize(size, size)
      .png()
      .toFile(resolve(PUBLIC_DIR, `icon-${size}.png`));
    console.log(`Generated icon-${size}.png`);
  }
}

generate().catch((err) => {
  console.error('Failed to generate icons:', err);
  process.exit(1);
});