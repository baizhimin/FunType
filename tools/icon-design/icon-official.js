// 图标最终方案 v2：键帽为主体
// v1 问题：手指占画面过大、键帽偏小，16/24px 下辨识度差。
// v2 调整：键帽放大到画面主体并上移居中，手指缩小成顶部探入的点缀。
const size = 1024;
const R = 228;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  <defs>
    <clipPath id="clip">
      <rect x="0" y="0" width="${size}" height="${size}" rx="${R}" ry="${R}"/>
    </clipPath>

    <radialGradient id="bg" cx="50%" cy="46%" r="82%">
      <stop offset="0%" stop-color="#263a96"/>
      <stop offset="40%" stop-color="#111849"/>
      <stop offset="100%" stop-color="#04050d"/>
    </radialGradient>

    <linearGradient id="capTop" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#8cfcff"/>
      <stop offset="46%" stop-color="#8070ff"/>
      <stop offset="100%" stop-color="#ff44d8"/>
    </linearGradient>

    <linearGradient id="capSide" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1fb8dc"/>
      <stop offset="50%" stop-color="#4436c6"/>
      <stop offset="100%" stop-color="#a02290"/>
    </linearGradient>

    <linearGradient id="capWell" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#12164c"/>
      <stop offset="100%" stop-color="#33287c"/>
    </linearGradient>

    <linearGradient id="skin" x1="20%" y1="0%" x2="80%" y2="100%">
      <stop offset="0%" stop-color="#fff2e4"/>
      <stop offset="55%" stop-color="#ffd2b2"/>
      <stop offset="100%" stop-color="#f2946f"/>
    </linearGradient>

    <linearGradient id="beam" x1="50%" y1="100%" x2="50%" y2="0%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/>
      <stop offset="40%" stop-color="#aef8ff" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#ff7ae0" stop-opacity="0"/>
    </linearGradient>

    <radialGradient id="underGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#a08cff" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="#5b4ae2" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#5b4ae2" stop-opacity="0"/>
    </radialGradient>

    <filter id="neon" x="-45%" y="-45%" width="190%" height="190%">
      <feGaussianBlur stdDeviation="22" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>

    <filter id="bigBlur" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="54"/>
    </filter>

    <filter id="fingerDrop" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="12" stdDeviation="14" flood-color="#03040e" flood-opacity="0.6"/>
    </filter>
  </defs>

  <g clip-path="url(#clip)">
    <rect x="0" y="0" width="${size}" height="${size}" fill="url(#bg)"/>

    <!-- 顶部环境光 -->
    <ellipse cx="512" cy="-10" rx="480" ry="170" fill="#7d6bff" opacity="0.28" filter="url(#bigBlur)"/>

    <!-- 键帽底部辉光 -->
    <ellipse cx="512" cy="800" rx="450" ry="190" fill="url(#underGlow)" filter="url(#bigBlur)"/>

    <!-- 透视网格 -->
    <g stroke="#6d8bff" stroke-opacity="0.14" stroke-width="2.5" fill="none">
      <path d="M 512 640 L 20 1024"/>
      <path d="M 512 640 L 220 1024"/>
      <path d="M 512 640 L 512 1024"/>
      <path d="M 512 640 L 804 1024"/>
      <path d="M 512 640 L 1004 1024"/>
      <path d="M 60 760 L 964 760"/>
      <path d="M 10 870 L 1014 870"/>
      <path d="M 0 970 L 1024 970"/>
    </g>

    <!-- 键帽投影 -->
    <ellipse cx="512" cy="872" rx="330" ry="46" fill="#010208" opacity="0.85" filter="url(#bigBlur)"/>

    <!-- ===== 键帽（主体，放大） ===== -->
    <g filter="url(#neon)">
      <!-- 底座 -->
      <path d="M 206 668 L 818 668 L 862 852 Q 866 884 832 884 L 192 884 Q 158 884 162 852 Z"
            fill="url(#capSide)"/>
      <!-- 顶面 -->
      <path d="M 234 566 Q 240 532 276 532 L 748 532 Q 784 532 790 566 L 818 668 Q 822 700 786 700 L 238 700 Q 202 700 206 668 Z"
            fill="url(#capTop)"/>
    </g>

    <!-- 内凹面 -->
    <path d="M 290 580 Q 296 562 316 562 L 708 562 Q 728 562 734 580 L 756 654 Q 760 678 734 678 L 290 678 Q 264 678 268 654 Z"
          fill="url(#capWell)"/>

    <!-- 内凹面描边 -->
    <path d="M 290 580 Q 296 562 316 562 L 708 562 Q 728 562 734 580 L 756 654 Q 760 678 734 678 L 290 678 Q 264 678 268 654 Z"
          fill="none" stroke="#ffffff" stroke-opacity="0.34" stroke-width="4"/>

    <!-- 顶面高光 -->
    <path d="M 244 552 Q 250 542 268 542 L 560 542 L 530 586 L 282 586 Q 256 586 252 570 Z"
          fill="#ffffff" opacity="0.32"/>

    <!-- ===== 冲击光束 ===== -->
    <path d="M 512 618 L 430 90 L 594 90 Z" fill="url(#beam)" opacity="0.38"/>
    <path d="M 512 618 L 482 160 L 542 160 Z" fill="url(#beam)" opacity="0.68"/>

    <!-- 接触点能量环 -->
    <ellipse cx="512" cy="616" rx="128" ry="30" fill="none" stroke="#ffffff" stroke-width="8" opacity="0.9" filter="url(#neon)"/>
    <ellipse cx="512" cy="616" rx="72" ry="17" fill="#ffffff" opacity="0.95" filter="url(#neon)"/>

    <!-- 放射粒子 -->
    <g fill="#c4f9ff">
      <circle cx="242" cy="548" r="9" opacity="0.95"/>
      <circle cx="196" cy="640" r="6" opacity="0.75"/>
      <circle cx="300" cy="480" r="5" opacity="0.85"/>
      <circle cx="782" cy="548" r="9" opacity="0.95"/>
      <circle cx="828" cy="640" r="6" opacity="0.75"/>
      <circle cx="724" cy="480" r="5" opacity="0.85"/>
    </g>
    <g fill="#ff9fea">
      <circle cx="344" cy="440" r="6" opacity="0.9"/>
      <circle cx="680" cy="440" r="6" opacity="0.9"/>
      <circle cx="150" cy="580" r="5" opacity="0.65"/>
      <circle cx="874" cy="580" r="5" opacity="0.65"/>
    </g>

    <!-- ===== 指尖（缩小，顶部探入） ===== -->
    <g filter="url(#fingerDrop)">
      <path d="M 448 -20
               Q 448 -40 512 -40
               Q 576 -40 576 -20
               L 573 210
               Q 572 290 548 340
               Q 532 376 512 386
               Q 492 376 476 340
               Q 452 290 451 210 Z"
            fill="url(#skin)"/>

      <!-- 指甲 -->
      <path d="M 478 186
               Q 478 146 512 146
               Q 546 146 546 186
               L 546 236
               Q 546 276 512 276
               Q 478 276 478 236 Z"
            fill="#fff8f1" opacity="0.9"/>
      <path d="M 488 174 Q 493 160 512 158 L 509 210 Q 492 204 488 186 Z"
            fill="#ffffff" opacity="0.62"/>

      <!-- 指节纹 -->
      <path d="M 460 96 Q 512 112 564 96" fill="none" stroke="#d97a55" stroke-opacity="0.45" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M 463 120 Q 512 134 561 120" fill="none" stroke="#d97a55" stroke-opacity="0.3" stroke-width="3.5" stroke-linecap="round"/>

      <!-- 左侧高光 -->
      <path d="M 458 -10 Q 458 -26 488 -30 L 482 200 Q 464 186 460 150 Z"
            fill="#ffffff" opacity="0.38"/>
      <!-- 右侧暗部 -->
      <path d="M 576 -20 L 573 210 Q 572 290 548 340 L 540 326 Q 558 278 560 210 L 562 -16 Z"
            fill="#c9603c" opacity="0.28"/>
    </g>
  </g>
</svg>`;

process.stdout.write(svg);
