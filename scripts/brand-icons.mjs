// Renders the raster icons from the SVGs in media/brand.
// Run from the repo root after `npm ci` in docs-site (sharp lives there):
//   node scripts/brand-icons.mjs
import { createRequire } from "node:module";
import fs from "node:fs";

const sharp = createRequire(
  new URL("../docs-site/package.json", import.meta.url),
)("sharp");
const brand = (name) => fs.readFileSync(`media/brand/${name}`);
const png = (svg, size) =>
  sharp(svg, { density: 72 * (size / 32) * 2 })
    .resize(size, size)
    .png()
    .toBuffer();

// An ICO file that stores PNG images (supported everywhere since Windows Vista).
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    head[e] = size % 256;
    head[e + 1] = size % 256;
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

const tile = brand("aivenue-app-icon.svg");
const out = {
  "extensions/vscode/media/icon.png": await png(tile, 256),
  "docs/favicon.png": await png(tile, 256),
  "docs/images/logo.png": await png(tile, 960),
  "docs-site/app/apple-icon.png": await png(tile, 180),
};
const favicon = ico(
  await Promise.all(
    [16, 32, 48].map(async (size) => ({ size, data: await png(tile, size) })),
  ),
);
out["docs/images/favicon.ico"] = favicon;
out["docs-site/app/favicon.ico"] = favicon;
// Social preview for the docs site (Open Graph / Twitter), 1200×630.
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#190e17"/>
  <rect x="0" y="606" width="1200" height="24" fill="#a90e38"/>
  <g transform="translate(96 120) scale(5)"><path fill="#ff536f" d="M1 28 13 4h6l12 24h-8L16 13 9 28z"/><path fill="#ffc2ce" d="m12 28 4-9 4 9z"/></g>
  <text x="96" y="400" fill="#f7edf1" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="92" font-weight="700" letter-spacing="-2">Aivenue Docs</text>
  <text x="98" y="470" fill="#ff7188" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="40"><tspan x="98">The open-source AI code assistant</tspan><tspan x="98" dy="54">for VS Code, JetBrains and the terminal</tspan></text>
</svg>`;
out["docs-site/public/og.png"] = await sharp(Buffer.from(og)).png().toBuffer();
// README banner (GitHub README and the VS Code extension page), 1500×500.
const banner = `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="500" viewBox="0 0 1500 500">
  <rect width="1500" height="500" fill="#190e17"/>
  <rect x="0" y="484" width="1500" height="16" fill="#a90e38"/>
  <g transform="translate(445 150) scale(5.4)"><path fill="#ff536f" d="M1 28 13 4h6l12 24h-8L16 13 9 28z"/><path fill="#ffc2ce" d="m12 28 4-9 4 9z"/></g>
  <text x="640" y="282" fill="#f7edf1" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="128" font-weight="700" letter-spacing="-3">Aivenue</text>
  <text x="644" y="340" fill="#ff7188" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="34">Open-source AI code assistant</text>
</svg>`;
const bannerPng = await sharp(Buffer.from(banner)).png().toBuffer();
out["media/readme.png"] = bannerPng;
out["media/github-readme.png"] = bannerPng;
for (const [file, data] of Object.entries(out)) fs.writeFileSync(file, data);
console.log(Object.keys(out).join("\n"));
