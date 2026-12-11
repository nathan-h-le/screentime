// Tạo icon PNG cho PWA từ public/favicon.svg
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
const svg = readFileSync('public/favicon.svg');
const full = readFileSync('public/favicon.svg', 'utf8').replace('rx="28"', 'rx="0"');
await sharp(svg, { density: 400 }).resize(192, 192).png().toFile('public/icon-192.png');
await sharp(svg, { density: 400 }).resize(512, 512).png().toFile('public/icon-512.png');
await sharp(Buffer.from(full), { density: 400 }).resize(180, 180).png().toFile('public/apple-touch-icon.png');
await sharp(Buffer.from(full), { density: 400 }).resize(410, 410)
  .extend({ top: 51, bottom: 51, left: 51, right: 51, background: '#6f9cf4' }).png().toFile('public/icon-maskable.png');
console.log('icons ok');
