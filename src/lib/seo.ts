import type { SiteIdentity } from './site-identity'
import { absoluteUrl } from './site-origin'

export function seoTitle(title: string | null | undefined, siteName: string): string {
  if (!title) return siteName
  return title.length > 50 ? title : `${title} - ${siteName}`
}

export function defaultOgImage(brand: SiteIdentity) {
  if (brand.logo && !brand.fixedCard) return { url: absoluteUrl(brand.logo), alt: brand.logoAlt }
  if (!brand.shareImage) return undefined
  return {
    ...brand.shareImage,
    url: absoluteUrl(brand.shareImage.url),
    alt: brand.name,
  }
}
