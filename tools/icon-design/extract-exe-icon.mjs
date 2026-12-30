// 从 exe 的 PE 资源段里把图标抠出来，确认实际嵌入的是哪一版
import fs from 'node:fs';
import path from 'node:path';

const exePath = process.argv[2];
const outDir = process.argv[3] || 'exe-icons';
fs.mkdirSync(outDir, { recursive: true });

const b = fs.readFileSync(exePath);

// --- PE 头 ---
const peOff = b.readUInt32LE(0x3c);
if (b.toString('ascii', peOff, peOff + 4) !== 'PE\0\0') throw new Error('不是 PE 文件');
const numSections = b.readUInt16LE(peOff + 6);
const sizeOpt = b.readUInt16LE(peOff + 20);
const optOff = peOff + 24;
const magic = b.readUInt16LE(optOff);
const dataDirOff = optOff + (magic === 0x20b ? 112 : 96);
const rsrcRVA = b.readUInt32LE(dataDirOff + 2 * 8);
const rsrcSize = b.readUInt32LE(dataDirOff + 2 * 8 + 4);

const secOff = optOff + sizeOpt;
const sections = [];
for (let i = 0; i < numSections; i++) {
  const o = secOff + i * 40;
  sections.push({
    name: b.toString('ascii', o, o + 8).replace(/\0+$/, ''),
    vsize: b.readUInt32LE(o + 8),
    vaddr: b.readUInt32LE(o + 12),
    rawsize: b.readUInt32LE(o + 16),
    rawoff: b.readUInt32LE(o + 20),
  });
}

function rvaToOff(rva) {
  for (const s of sections) {
    const span = Math.max(s.vsize, s.rawsize);
    if (rva >= s.vaddr && rva < s.vaddr + span) return rva - s.vaddr + s.rawoff;
  }
  throw new Error('RVA 无法映射: ' + rva.toString(16));
}

const rsrcBase = rvaToOff(rsrcRVA);
console.log('资源段 RVA=0x' + rsrcRVA.toString(16), 'size=' + rsrcSize, '文件偏移=' + rsrcBase);

function readDir(off) {
  const named = b.readUInt16LE(off + 12);
  const id = b.readUInt16LE(off + 14);
  const entries = [];
  for (let i = 0; i < named + id; i++) {
    const e = off + 16 + i * 8;
    const nameOrId = b.readUInt32LE(e);
    const offsetToData = b.readUInt32LE(e + 4);
    entries.push({
      id: nameOrId & 0x80000000 ? 'name@' + (nameOrId & 0x7fffffff) : nameOrId,
      isDir: (offsetToData & 0x80000000) !== 0,
      off: offsetToData & 0x7fffffff,
    });
  }
  return entries;
}

const RT_ICON = 3;
const RT_GROUP_ICON = 14;

const types = readDir(rsrcBase);
const icons = [];
let groupCount = 0;

for (const t of types) {
  if (t.id !== RT_ICON && t.id !== RT_GROUP_ICON) continue;
  if (!t.isDir) continue;
  for (const nameEntry of readDir(rsrcBase + t.off)) {
    if (!nameEntry.isDir) continue;
    for (const langEntry of readDir(rsrcBase + nameEntry.off)) {
      if (langEntry.isDir) continue;
      const de = rsrcBase + langEntry.off;
      const dataRVA = b.readUInt32LE(de);
      const size = b.readUInt32LE(de + 4);
      const dataOff = rvaToOff(dataRVA);
      const data = b.subarray(dataOff, dataOff + size);
      if (t.id === RT_GROUP_ICON) {
        groupCount++;
        console.log(`GROUP_ICON id=${nameEntry.id} size=${size}`);
      } else {
        // RT_ICON 的数据可能是 PNG，也可能是 BMP DIB
        const isPng = data[0] === 0x89 && data[1] === 0x50;
        icons.push({ id: nameEntry.id, size, data, isPng, dataOff });
      }
    }
  }
}

console.log(`\n共 ${groupCount} 个图标组，${icons.length} 个图标条目：`);
for (const ic of icons) {
  let dim = '?';
  if (ic.isPng) {
    dim = ic.data.readUInt32BE(16) + 'x' + ic.data.readUInt32BE(20);
  } else {
    const w = ic.data.readInt32LE(4);
    const h = ic.data.readInt32LE(8);
    dim = (w || 256) + 'x' + (h / 2 || 256);
  }
  const ext = ic.isPng ? 'png' : 'bmp';
  const file = path.join(outDir, `icon-id${ic.id}-${dim}.${ext}`);
  fs.writeFileSync(file, ic.data);
  console.log(`  id=${ic.id} ${dim} ${ic.isPng ? 'PNG' : 'BMP'} ${ic.size}B 偏移=${ic.dataOff} -> ${file}`);
}
