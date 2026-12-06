import { sitePack, type SitePack } from '../site-pack'
import { mediaAlt, mediaUrl } from './content'

export const DEFAULT_SITE_NAME = sitePack.name
export const DEFAULT_ACCENT = sitePack.accent

export type SiteIdentity = ReturnType<typeof resolveSiteIdentity>

export function resolveSiteIdentity(settings: {
  siteName?: string | null
  tagline?: string | null
  logo?: unknown
  accentColor?: string | null
}, pack: SitePack = sitePack) {
  const mastheadName = settings.siteName?.trim() || pack.name
  const bundledBrand = mastheadName === pack.name || Boolean(pack.aliases?.includes(mastheadName.toLowerCase()))
  // Existing installations can keep their original metadata and social-card
  // identity while still honoring the logo and name that editors saved.
  const usePack = Boolean(pack.keepBundledIdentity || bundledBrand)
  const name = pack.keepBundledIdentity ? pack.name : mastheadName
  const logo = mediaUrl(settings.logo, pack.keepBundledIdentity ? 'thumbnail' : 'original')
  const accent = settings.accentColor?.trim()
  return {
    name,
    mastheadName,
    structuredName: pack.localName ? `${pack.localName} - ${name}` : name,
    shareImage: usePack ? pack.shareImage : undefined,
    fixedCard: Boolean(pack.keepBundledIdentity),
    bundledBrand,
    usePack,
    localName: (usePack && pack.localName) || name,
    adminName: (usePack && pack.adminName) || name,
    description: settings.tagline?.trim() || name,
    logo,
    logoAlt: mediaAlt(settings.logo) || mastheadName,
    accent: !pack.keepBundledIdentity && accent && /^#[\da-f]{6}$/i.test(accent) ? accent : undefined,
  }
}
