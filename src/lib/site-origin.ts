import { sitePack } from '../site-pack'

export const siteUrl = (process.env.NEXT_PUBLIC_SERVER_URL || sitePack.origin).replace(
  /\/+$/,
  '',
)

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${siteUrl}${normalizedPath}`
}
