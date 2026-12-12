// A two-ink print. The furrows meet at the spine of an open book.
const leaves = [
  [211, 104, 36, 0.88],
  [157, 150, -13, 0.87],
  [167, 173, 74, 0.95],
  [101, 191, -32, 1.14],
  [125, 237, -63, 1.1],
  [217, 219, 57, 0.88],
  [132, 258, 88, 1.13],
  [114, 319, -59, 1.22],
  [181, 303, 76, 1.03],
  [119, 366, 69, 0.98],
  [584, 357, 13, 0.94],
  [598, 351, 63, 0.96],
  [568, 367, -29, 0.84],
  [551, 380, -69, 0.86],
]

export function FieldPrint() {
  return (
    <svg
      className="ob-print"
      viewBox="0 0 660 400"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <g id="ob-fig">
          <path d="M-3 1C-18-15-45-69-20-100Q-6-118 2-137Q39-85 27-46Q22-24-3 1Z" />
          <g fill="none" stroke="#a4c3a2" strokeLinecap="round" strokeWidth="1.8">
            <path d="M-3 2Q-13-56 2-119M-5-26Q-19-47-23-61M-5-38Q11-51 19-74M-5-62Q-17-75-18-92M-3-76Q9-87 13-102" />
          </g>
        </g>
        <filter id="ob-speckle" x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".57"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>
      <rect width="660" height="400" fill="#f4edd8" />
      <g transform="translate(400 164)" stroke="#d9883b" strokeWidth="1.6">
        {Array.from({ length: 84 }, (_, i) => (
          <path
            key={i}
            d={`M${90 + (i % 3) * 4} 0h${49 - (i % 4) * 4}`}
            transform={`rotate(${(i * 360) / 84})`}
          />
        ))}
        <circle r="78" fill="#e7a14a" stroke="none" />
      </g>
      <path d="M0 148Q112 144 212 189T441 174T660 130V400H0Z" fill="#afc5aa" />
      <path d="M0 130C207 219 289 92 623 254L660 400H0Z" fill="#779d86" />
      <path d="M0 236C179 294 320 173 660 125V400H0Z" fill="#4a8071" />
      <path d="M0 215Q172 200 326 296Q506 178 660 184V400H0Z" fill="#195348" />
      <g stroke="#afd3b4" strokeWidth="2.3" fill="none">
        {Array.from({ length: 18 }, (_, i) => (
          <path
            key={i}
            d={`M-20 ${220 + i * 8} Q172 ${200 + i * 7} 326 ${296 + i * 7} Q506 ${178 + i * 8} 700 ${184 + i * 8}`}
          />
        ))}
      </g>
      <path d="M-20 300Q180 279 430 417H-20ZM341 420Q481 294 660 282V420Z" fill="#0c3a33" />
      <g fill="#103e35">
        <path
          d="M111 400Q101 230 220 90M133 240Q198 234 250 200M130 254Q107 194 79 154M160 183L155 113M110 343Q152 301 215 297"
          stroke="#103e35"
          fill="none"
          strokeWidth="7"
        />
        {leaves.map(([x, y, angle, scale]) => (
          <use
            key={x}
            href="#ob-fig"
            transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
          />
        ))}
      </g>
      <path
        d="M513 63q12-2 19 7q4-11 17-16M550 79q8-1 12 5q5-8 12-10M237 74q5-6 14-3q0-6 10-10"
        fill="none"
        stroke="#193a32"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect
        width="660"
        height="400"
        filter="url(#ob-speckle)"
        opacity=".27"
        style={{ mixBlendMode: 'overlay' }}
      />
    </svg>
  )
}
