import NextImage, { type ImageProps } from 'next/image'

// Drop-in replacement for `next/image` that bypasses Next.js's image
// optimizer when the src URL contains URL-encoded characters in its path.
// An object key can include a literal percent escape. The image optimizer's
// extra decoding pass can turn it into a different key, so serve the URL
// directly when the source already contains escapes.
export function CdnImage(props: ImageProps) {
  const src = typeof props.src === 'string' ? props.src : ''
  const needsBypass = /%[0-9A-Fa-f]{2}/.test(src)
  return <NextImage {...props} unoptimized={needsBypass || props.unoptimized} />
}
