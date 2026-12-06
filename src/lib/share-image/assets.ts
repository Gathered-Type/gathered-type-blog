import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { sitePack } from '../../site-pack'

import { GlobalFonts } from '@napi-rs/canvas'

// Font registration + asset loading for the canvas-based share-image renderer.
// We use @napi-rs/canvas (Skia + HarfBuzz) rather than satori because satori has
// no complex-text shaper and renders Khmer (coeng stacking + pre-base vowel
// reordering) as gibberish. Skia shapes Khmer correctly.
//
// Three TTFs mirror the site's `--font-display` heading stack (styles.css):
//   Lilita One — Latin display (matches `.post-title` Latin)
//   Bayon      — Khmer display (the heavy Khmer face; Lilita One has no Khmer)
//   Roboto     — clean Latin sans for the site label
// Listed in that order in `ctx.font`, Skia uses Lilita One for Latin and falls
// back per-glyph to Bayon for Khmer — same intent as the website, with correct shaping.

const FONT_DIR = path.join(process.cwd(), 'public', 'fonts')

export const SHARE_FONT_FAMILY = {
  display: 'Lilita One',
  khmer: 'Bayon',
  sans: 'Roboto',
} as const

let registered = false

export function registerShareFonts(): void {
  if (registered) return
  GlobalFonts.registerFromPath(
    path.join(FONT_DIR, 'lilita-one', 'LilitaOne-Regular.ttf'),
    SHARE_FONT_FAMILY.display,
  )
  GlobalFonts.registerFromPath(path.join(FONT_DIR, 'bayon', 'Bayon-Regular.ttf'), SHARE_FONT_FAMILY.khmer)
  GlobalFonts.registerFromPath(path.join(FONT_DIR, 'roboto', 'Roboto-Regular.ttf'), SHARE_FONT_FAMILY.sans)
  registered = true
}

// Fallback background (the site-wide default OG banner) for posts whose featured
// image is missing/unreachable — read once and reused.
function assetPath(url: string) {
  return path.join(process.cwd(), 'public', path.basename(url))
}

let defaultBgPromise: Promise<Buffer> | null = null

export function loadDefaultBackground(): Promise<Buffer> {
  if (!defaultBgPromise) {
    defaultBgPromise = readFile(assetPath(sitePack.shareImage.url))
  }
  return defaultBgPromise
}

// The installed mark as VECTOR path data parsed from the bundled SVG, so
// the card reflects whatever SVG is on disk (no hardcoded paths) AND draws crisp:
// filling vector paths lets Skia anti-alias at the final resolution, vs a
// rasterizing and shrinking, which can make high-contrast edges jagged.
// The card supplies the fill color. The vector is read and parsed once.
export type LogoVector = { paths: string[]; vbW: number; vbH: number }
let logoVectorPromise: Promise<LogoVector> | null = null

export function loadLogoVector(): Promise<LogoVector> {
  if (!logoVectorPromise) {
    logoVectorPromise = readFile(
      assetPath(sitePack.shareMark),
      'utf8',
    ).then((svg) => {
      const vb = svg.match(/viewBox="([\d.\s-]+)"/)
      const nums = vb ? vb[1].trim().split(/\s+/).map(Number) : []
      const paths = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map((m) => m[1])
      return { paths, vbW: nums[2] || 352, vbH: nums[3] || 168 }
    })
  }
  return logoVectorPromise
}
