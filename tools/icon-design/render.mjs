// 把 SVG 方案渲染成 PNG（各尺寸）与 Windows ICO
// 兼容性要点：
//   - 256x256 用 PNG 压缩（Windows Vista+ 的常规做法）
//   - 其余小尺寸用未压缩的 BMP DIB + AND 蒙版，这是所有 Windows Shell 组件
//     （资源管理器、任务栏、文件属性页、打开方式列表）都认的经典格式
//   - 早期版本所有尺寸都用 PNG 压缩，资源管理器里图标不刷新
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, 'out');
mkdirSync(outDir, { recursive: true });

const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];
const PNG_SIZES = [512, 1024];

/** 把 RGBA 原始像素打包成 ICO 内的 BMP DIB（含 AND 蒙版） */
function toDib(rgba, size) {
  const rowBytes = size * 4;
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0); // biSize
  header.writeInt32LE(size, 4); // biWidth
  header.writeInt32LE(size * 2, 8); // biHeight = 实际高度 × 2（含蒙版）
  header.writeUInt16LE(1, 12); // biPlanes
  header.writeUInt16LE(32, 14); // biBitCount
  header.writeUInt32LE(0, 16); // BI_RGB
  header.writeUInt32LE(rowBytes * size, 20); // biSizeImage

  // XOR 数据：自下而上，BGRA 顺序
  const xor = Buffer.alloc(rowBytes * size);
  for (let y = 0; y < size; y++) {
    const src = (size - 1 - y) * rowBytes;
    const dst = y * rowBytes;
    for (let x = 0; x < size; x++) {
      const s = src + x * 4;
      const d = dst + x * 4;
      xor[d] = rgba[s + 2]; // B
      xor[d + 1] = rgba[s + 1]; // G
      xor[d + 2] = rgba[s]; // R
      xor[d + 3] = rgba[s + 3]; // A
    }
  }

  // AND 蒙版：1bpp，每行按 4 字节对齐。全透明处置 1，其余置 0。
  const maskRow = Math.ceil(size / 32) * 4;
  const mask = Buffer.alloc(maskRow * size);
  for (let y = 0; y < size; y++) {
    const src = (size - 1 - y) * rowBytes;
    for (let x = 0; x < size; x++) {
      if (rgba[src + x * 4 + 3] === 0) {
        const bit = y * maskRow + (x >> 3);
        mask[bit] |= 0x80 >> (x & 7);
      }
    }
  }

  return Buffer.concat([header, xor, mask]);
}

async function render(name) {
  const svg = execFileSync(process.execPath, [join(here, `${name}.js`)], {
    maxBuffer: 64 * 1024 * 1024,
  });

  const pngs = {};
  const dibs = {};

  for (const s of [...ICO_SIZES, ...PNG_SIZES]) {
    const img = sharp(svg, { density: 384 }).resize(s, s, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });
    pngs[s] = await img.clone().png().toBuffer();
    if (ICO_SIZES.includes(s) && s < 256) {
      dibs[s] = toDib(await img.clone().ensureAlpha().raw().toBuffer(), s);
    }
  }

  writeFileSync(join(outDir, `${name}-1024.png`), pngs[1024]);
  writeFileSync(join(outDir, `${name}-512.png`), pngs[512]);

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(ICO_SIZES.length, 4);

  const entries = [];
  const dataParts = [];
  let offset = 6 + ICO_SIZES.length * 16;

  for (const s of ICO_SIZES) {
    const data = s === 256 ? pngs[256] : dibs[s];
    const e = Buffer.alloc(16);
    e.writeUInt8(s >= 256 ? 0 : s, 0);
    e.writeUInt8(s >= 256 ? 0 : s, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    dataParts.push(data);
    offset += data.length;
  }

  const ico = Buffer.concat([header, ...entries, ...dataParts]);
  writeFileSync(join(outDir, `${name}.ico`), ico);

  console.log(`${name}: 1024png=${pngs[1024].length}B ico=${ico.length}B`);
  console.log(`  格式 ${ICO_SIZES.map((s) => `${s}:${s === 256 ? 'PNG' : 'BMP'}`).join(' ')}`);
}

const names = process.argv.slice(2);
if (names.length === 0) {
  console.error('用法: node render.mjs <icon-b> ...');
  process.exit(1);
}

for (const n of names) {
  await render(n);
}
