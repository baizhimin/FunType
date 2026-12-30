// 小尺寸预览拼图：检查 256/128/64/48/32/24/16 下的辨识度
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const name = process.argv[2] ?? 'icon-b';
mkdirSync(join(here, 'out'), { recursive: true });
const svg = execFileSync(process.execPath, [join(here, `${name}.js`)], { maxBuffer: 64 * 1024 * 1024 });

const sizes = [256, 128, 64, 48, 32, 24, 16];
const pad = 24;
const W = sizes.reduce((a, s) => a + s + pad, pad);
const H = 256 + pad * 2 + 90;

const composites = [];
let x = pad;
for (const s of sizes) {
  const buf = await sharp(svg, { density: 384 }).resize(s, s).png().toBuffer();
  composites.push({ input: buf, left: x, top: pad + (256 - s) / 2 });
  x += s + pad;
}

// 深色背景条（模拟任务栏）+ 浅色背景条（模拟资源管理器）
const dark = await sharp({
  create: { width: W, height: 70, channels: 4, background: { r: 32, g: 32, b: 32, alpha: 1 } },
}).png().toBuffer();
composites.push({ input: dark, left: 0, top: 256 + pad * 2 });

let x2 = pad;
for (const s of [48, 32, 24, 16]) {
  const buf = await sharp(svg, { density: 384 }).resize(s, s).png().toBuffer();
  composites.push({ input: buf, left: x2, top: 256 + pad * 2 + (70 - s) / 2 });
  x2 += s + pad;
}

const out = await sharp({
  create: { width: W, height: H, channels: 4, background: { r: 245, g: 246, b: 250, alpha: 1 } },
})
  .composite(composites)
  .png()
  .toBuffer();

writeFileSync(join(here, 'out', `${name}-sizes.png`), out);
console.log(`${name}-sizes.png ${W}x${H}`);
