/** Illustrated kalyana mandapam: thoranam of mango leaves, swaying marigold strings, lit deepams. */
export function MandapamScene({ className = "" }: { className?: string }) {
  const leaves = Array.from({ length: 13 }, (_, i) => 130 + i * 28.3);
  const strings = [150, 205, 260, 340, 395, 450];
  const lamps = [70, 160, 440, 530];
  return (
    <svg className={className} viewBox="0 0 600 520" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id="pil" x1="0" x2="1">
          <stop offset="0" stopColor="#8f0e25" />
          <stop offset=".45" stopColor="#c8193a" />
          <stop offset="1" stopColor="#8f0e25" />
        </linearGradient>
        <linearGradient id="roof" x1="0" y1="0" y2="1">
          <stop offset="0" stopColor="#d42a49" />
          <stop offset="1" stopColor="#9b1029" />
        </linearGradient>
        <radialGradient id="mg">
          <stop offset="0" stopColor="#ffd84d" />
          <stop offset="1" stopColor="#f08a00" />
        </radialGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#fff3b0" stopOpacity=".9" />
          <stop offset="1" stopColor="#fff3b0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lf" x1="0" x2="1">
          <stop offset="0" stopColor="#2f6b2f" />
          <stop offset="1" stopColor="#4f9a3a" />
        </linearGradient>
      </defs>

      <ellipse cx="300" cy="512" rx="290" ry="18" fill="#c98a00" opacity=".45" />
      <rect x="40" y="488" width="520" height="24" rx="4" fill="#fff3d0" />
      <rect x="60" y="472" width="480" height="20" rx="4" fill="#fde7a8" />

      <path d="M70 150 Q300 40 530 150 L530 176 L70 176Z" fill="url(#roof)" />
      <path d="M70 176 H530" stroke="#f4b400" strokeWidth="6" />
      <path d="M210 100 Q300 58 390 100" stroke="#f4b400" strokeWidth="4" fill="none" />
      <circle cx="300" cy="96" r="14" fill="#f4b400" />
      <path d="M300 70 l6 14 h-12z" fill="#f4b400" />

      <rect x="92" y="176" width="30" height="296" fill="url(#pil)" />
      <rect x="84" y="176" width="46" height="14" fill="#f4b400" />
      <rect x="84" y="458" width="46" height="14" fill="#f4b400" />
      <rect x="478" y="176" width="30" height="296" fill="url(#pil)" />
      <rect x="470" y="176" width="46" height="14" fill="#f4b400" />
      <rect x="470" y="458" width="46" height="14" fill="#f4b400" />

      {/* Thoranam: mango leaves hung from the beam */}
      <g>
        {leaves.map((x, i) => (
          <g key={x} className="animate-sway [transform-box:fill-box] [transform-origin:50%_0]" style={{ animationDelay: `${-i * 0.35}s` }}>
            <g transform={`translate(${x} 182) scale(.62)`}>
              <path d="M0 0C11 14 11 38 0 56C-11 38-11 14 0 0Z" fill="url(#lf)" />
              <path d="M0 4V52" stroke="#1c461c" strokeWidth="1.4" />
            </g>
          </g>
        ))}
      </g>

      {/* Marigold strings */}
      <g>
        {strings.map((x, i) => (
          <g key={x} className="animate-sway [transform-box:fill-box] [transform-origin:50%_0]" style={{ animationDuration: `${4.2 + (i % 3) * 0.7}s`, animationDelay: `${-i * 0.6}s` }}>
            <path d={`M${x} 214V${300 + (i % 2) * 40}`} stroke="#7a3b10" strokeWidth="1.5" />
            {Array.from({ length: 6 + (i % 2) * 2 }, (_, k) => (
              <g key={k} transform={`translate(${x} ${222 + k * 15})`}>
                <circle r="8" fill="url(#mg)" />
                <circle r="2.8" fill="#c45a00" />
              </g>
            ))}
          </g>
        ))}
      </g>

      <path d="M130 190 Q300 300 470 190" stroke="#7a3b10" strokeWidth="4" fill="none" />

      {/* Stage and kolam */}
      <rect x="220" y="400" width="160" height="72" rx="10" fill="#fff3d0" />
      <path d="M232 400 Q300 360 368 400" fill="#f4b400" />
      <g fill="none" stroke="#b3122e" strokeWidth="2.4">
        <circle cx="300" cy="438" r="16" />
        <path d="M300 418v40M280 438h40M286 424l28 28M314 424l-28 28" />
      </g>

      {/* Deepams */}
      {lamps.map((x) => (
        <g key={x} transform={`translate(${x} 470)`}>
          <circle cy="-30" r="26" fill="url(#glow)" />
          <path d="M-18 -6h36l-7 10h-22z" fill="#c45a00" />
          <path d="M-12 -6q12 8 24 0" fill="#f4b400" />
          <path className="animate-flick [transform-box:fill-box] [transform-origin:50%_100%]" d="M0 -30c6 8 6 15 0 22c-6-7-6-14 0-22z" fill="#ffb300" />
        </g>
      ))}
    </svg>
  );
}
