// The margin on the homepage and the end of an article each use one sprig.
export function Sprig() {
  return (
    <svg
      className="notebook-sprig"
      aria-hidden="true"
      viewBox="0 0 236 102"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.15"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <g id="notebook-leaf">
          <path
            fill="currentColor"
            fillOpacity=".1"
            d="M0 0Q14-16 36-9Q50-5 64-8Q49 9 32 9Q19 10 0 0Z"
          />
          <path d="M0 0C18-6 42 3 64-8M9-2L19-9M16-2Q24-7 31-10M24-2L38-8M31-1L44-6M38-2L48-5M46-3L54-5" />
          <path
            strokeWidth=".75"
            d="M10-2L21 6M17-2L30 8M23-2L36 7M29-1L41 6M35-1L46 4M41-2L50 1M47-3L54-1"
          />
        </g>
        <g id="notebook-berry">
          <path d="M0 0Q2-3 1-7M1-7C-7-8-6-23 1-23C10-23 9-9 1-7Z" fill="currentColor" />
          <path d="M-2-15Q-2-20 1-21" stroke="var(--reader-paper)" strokeWidth="1.5" />
        </g>
      </defs>
      <path d="M9 89C54 74 122 52 191 29M9 91C45 78 90 65 124 51M51 75Q64 63 71 42M81 64L124 72M111 55Q129 41 136 24M148 44Q164 45 179 52" />
      <use href="#notebook-leaf" transform="translate(57 68) rotate(-108) scale(.89 .91)" />
      <use href="#notebook-leaf" transform="translate(65 57) rotate(-46) scale(.92 .88)" />
      <use href="#notebook-leaf" transform="translate(53 75) rotate(28) scale(.8 .73)" />
      <use href="#notebook-leaf" transform="translate(87 65) rotate(14) scale(1.03 .97)" />
      <use href="#notebook-leaf" transform="translate(120 47) rotate(-87) scale(.68 .71)" />
      <use href="#notebook-leaf" transform="translate(127 39) rotate(-33) scale(.86 .8)" />
      <use href="#notebook-leaf" transform="translate(149 44) rotate(29) scale(1.06 .95)" />
      <use href="#notebook-leaf" transform="translate(166 38) rotate(-13) scale(1.04 .94)" />
      <use href="#notebook-berry" transform="translate(91 61) rotate(34)" />
      <use href="#notebook-berry" transform="translate(94 60) rotate(-7) scale(.83)" />
      <use href="#notebook-berry" transform="translate(123 52) rotate(110) scale(.86)" />
    </svg>
  )
}
