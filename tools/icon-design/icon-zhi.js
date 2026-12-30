// 正式图标：蓝色圆角方块 + 白色“指”字（与界面左上角品牌标一致的风格）
// 要点：
//   - 满版圆角方块（圆角约 28%），四角透明，Windows 任务栏 / 资源管理器 / 标题栏都清爽
//   - 渐变沿用界面品牌标的 #4f7bf7 → #2f55d8，135° 方向
//   - “指”字用微软雅黑粗体，墨迹高度约占画布 60%，16px 小图标下仍能认出字形
const size = 1024;
const R = 288;
// 微软雅黑粗体的墨迹中心在基线上方约 0.35em；基线设为 512 + 0.35*fontSize 即可把字垂直居中
const fontSize = 640;
const baseline = Math.round(size / 2 + 0.35 * fontSize);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4f7bf7"/>
      <stop offset="100%" stop-color="#2f55d8"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${size}" height="${size}" rx="${R}" ry="${R}" fill="url(#bg)"/>
  <text x="${size / 2}" y="${baseline}" text-anchor="middle" font-family="Microsoft YaHei, Microsoft YaHei UI, sans-serif" font-weight="700" font-size="${fontSize}" fill="#ffffff">指</text>
</svg>`;

process.stdout.write(svg);
