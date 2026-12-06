import { sitePack } from '@/site-pack'
import React from 'react'
import type { SiteIdentity } from '@/lib/site-identity'
import { getSiteIdentity } from '@/lib/get-site-identity'

export function BrandMark({ brand, size }: { brand: SiteIdentity; size: string }) {
  const style = { width: size, height: size, display: 'block', objectFit: 'contain' as const }
  const mark = sitePack.adminMarkVector
  if (mark) {
    return (
      <svg viewBox={mark.viewBox} role="img" aria-label={brand.adminName} style={{ width: size, height: size, display: 'block' }}>
        <path fill={sitePack.accent} d={mark.path} />
      </svg>
    )
  }
  const source = brand.logo || (brand.bundledBrand ? sitePack.adminMark : undefined)
  if (!source) return <span aria-label={brand.name}>{Array.from(brand.name)[0]}</span>
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={source} alt={brand.logoAlt} style={style} />
}

export async function BrandIcon() {
  return <BrandMark brand={await getSiteIdentity()} size="1.75rem" />
}
