// Draws every app icon from the logo in lib/mark.ts. Run with: npm run icons
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { CAP, TOES } from '../lib/mark';

const RED = '#c8102e';
const mark = TOES.map(({ x, y, rx, ry, turn }) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${x} ${y})"/>`).join('') + `<path d="${CAP}"/>`;
/** A red tile with the white paw. "fill" is how much of the tile the paw takes, "round" its corners. */
const tile = (fill: number, round: number) => {
  const edge = 64 * (1 - fill) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${round}" fill="${RED}"/><g fill="#fff" transform="translate(${edge} ${edge}) scale(${fill})">${mark}</g></svg>\n`;
};
const png = (svg: string, size: number) => sharp(Buffer.from(svg), { density: 72 * size / 64 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
const at = (path: string) => new URL(`../${path}`, import.meta.url);

writeFileSync(at('app/icon.svg'), tile(.78, 14));
writeFileSync(at('app/apple-icon.png'), await png(tile(.66, 0), 180)); // iOS rounds the corners itself
writeFileSync(at('public/icon-192.png'), await png(tile(.7, 14), 192));
writeFileSync(at('public/icon-512.png'), await png(tile(.7, 14), 512));
writeFileSync(at('public/icon-maskable.png'), await png(tile(.56, 0), 512)); // Android cuts it to a circle

// an .ico is a list of PNGs behind a small header
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map(size => png(tile(size === 16 ? .86 : .8, 12), size)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
images.reduce((offset, image, i) => {
  const entry = 6 + 16 * i;
  head.writeUInt8(sizes[i], entry);
  head.writeUInt8(sizes[i], entry + 1);
  head.writeUInt16LE(1, entry + 4);
  head.writeUInt16LE(32, entry + 6);
  head.writeUInt32LE(image.length, entry + 8);
  head.writeUInt32LE(offset, entry + 12);
  return offset + image.length;
}, head.length);
writeFileSync(at('app/favicon.ico'), Buffer.concat([head, ...images]));
