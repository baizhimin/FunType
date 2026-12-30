// 正式图标（蓝色主题）：霓虹键帽 + 输入光标
// 老板选定的方向：蓝色主题色。构图沿用方案 B（极简、无手指、键帽为主体）。
// 构图要点：
//   - 键帽放大居中，占画面约 2/3，小尺寸下依然能认出「键帽」轮廓
//   - 光标做成带上下横线的 I 形（文本输入光标），比纯竖线更像“打字”
//   - 整体裁到圆角矩形内，避免辉光溢出产生毛边
const size = 1024;
const R = 228;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <defs>
    <clipPath id="clip">
      <rect x="0" y="0" width="${size}" height="${size}" rx="${R}" ry="${R}"/>
    </clipPath>

    <radialGradient id="bg" cx="50%" cy="42%" r="78%">
      <stop offset="0%" stop-color="#0a1a4a"/>
      <stop offset="50%" stop-color="#081338"/>
      <stop offset="100%" stop-color="#02050f"/>
    </radialGradient>

    <!-- 顶面：浅蓝 → 亮蓝 → 深蓝 -->
    <linearGradient id="capTop" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#7fdcff"/>
      <stop offset="48%" stop-color="#3b82ff"/>
      <stop offset="100%" stop-color="#1d4bff"/>
    </linearGradient>

    <!-- 底座：比顶面暗一档的蓝 -->
    <linearGradient id="capSide" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1c46bd"/>
      <stop offset="50%" stop-color="#2156d8"/>
      <stop offset="100%" stop-color="#14307f"/>
    </linearGradient>

    <!-- 内凹面：近黑的深蓝 -->
    <linearGradient id="capWell" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#061031"/>
      <stop offset="100%" stop-color="#0d1a52"/>
    </linearGradient>

    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#5b8cff" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#3b63ff" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="#3b63ff" stop-opacity="0"/>
    </radialGradient>

    <filter id="neon" x="-45%" y="-45%" width="190%" height="190%">
      <feGaussianBlur stdDeviation="24" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>

    <filter id="cursorGlow" x="-120%" y="-120%" width="340%" height="340%">
      <feGaussianBlur stdDeviation="20" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>

    <filter id="bigBlur" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="58"/>
    </filter>
  </defs>

  <g clip-path="url(#clip)">
    <rect x="0" y="0" width="${size}" height="${size}" fill="url(#bg)"/>

    <!-- 键帽周围的柔和辉光 -->
    <ellipse cx="512" cy="520" rx="470" ry="400" fill="url(#halo)" filter="url(#bigBlur)"/>

    <!-- 底部投影 -->
    <ellipse cx="512" cy="868" rx="340" ry="44" fill="#01020a" opacity="0.8" filter="url(#bigBlur)"/>

    <!-- ===== 键帽 ===== -->
    <g filter="url(#neon)">
      <!-- 底座（向下收窄的梯形） -->
      <path d="M 262 700
               L 762 700
               L 832 806
               Q 850 852 794 852
               L 230 852
               Q 174 852 192 806 Z"
            fill="url(#capSide)"/>

      <!-- 顶面（上窄下宽的圆角梯形） -->
      <path d="M 284 420
               Q 292 358 356 358
               L 668 358
               Q 732 358 740 420
               L 790 630
               Q 804 706 728 706
               L 296 706
               Q 220 706 234 630 Z"
            fill="url(#capTop)"/>
    </g>

    <!-- 内凹面 -->
    <path d="M 322 440
             Q 330 398 372 398
             L 652 398
             Q 694 398 702 440
             L 740 606
             Q 752 664 692 664
             L 332 664
             Q 272 664 284 606 Z"
          fill="url(#capWell)"/>

    <!-- 内凹面描边（让边缘有厚度感） -->
    <path d="M 322 440
             Q 330 398 372 398
             L 652 398
             Q 694 398 702 440
             L 740 606
             Q 752 664 692 664
             L 332 664
             Q 272 664 284 606 Z"
          fill="none" stroke="#ffffff" stroke-opacity="0.26" stroke-width="3.5"/>

    <!-- ===== 输入光标（I 形） ===== -->
    <g filter="url(#cursorGlow)">
      <!-- 竖线 -->
      <rect x="498" y="462" width="28" height="150" rx="5" fill="#f2f7ff"/>
      <!-- 上横线 -->
      <rect x="468" y="460" width="88" height="24" rx="12" fill="#f2f7ff"/>
      <!-- 下横线 -->
      <rect x="468" y="590" width="88" height="24" rx="12" fill="#f2f7ff"/>
    </g>
  </g>
</svg>`;

process.stdout.write(svg);
