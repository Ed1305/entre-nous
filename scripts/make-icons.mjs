// Renders the app icons from public/icons/icon.svg (run: node scripts/make-icons.mjs)
import sharp from "sharp";
const src = "public/icons/icon.svg";
const out = [
  ["public/icons/icon-192.png", 192],
  ["public/icons/icon-512.png", 512],
  ["public/icons/apple-touch-icon.png", 180],
];
for (const [file, size] of out) await sharp(src).resize(size, size).png().toFile(file);
// maskable: keep the rings inside the 80% safe zone
const pad = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#542535"/><g transform="translate(51 51) scale(0.8)"><circle cx="210" cy="256" r="104" fill="none" stroke="#FAF8F4" stroke-width="18"/><circle cx="302" cy="256" r="104" fill="none" stroke="#C5A36B" stroke-width="18"/></g></svg>`);
await sharp(pad).resize(512, 512).png().toFile("public/icons/icon-maskable-512.png");
await sharp(src).resize(32, 32).png().toFile("src/app/icon.png");
console.log("icons ok");
