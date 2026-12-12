import { sitePack } from '@/site-pack'
import { siteLocale } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Metadata } from 'next'
import { defaultOgImage } from '@/lib/seo'
import { absoluteUrl } from '@/lib/site-origin'
import { installationReader } from '@/site-pack/generated/reader'
import { ReaderHome } from '@/themes/home'

// Homepage-specific metadata. Differs from the layout default in tone:
// emphasizes discovery so the search snippet reads like an entry
// point to the catalogue, not just a brand statement.
export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const image = defaultOgImage(brand)
  const title = brand.usePack ? sitePack.title ?? brand.name : brand.name
  const description = brand.usePack ? sitePack.homeDescription ?? brand.description : brand.description
  return {
    title,
    description,
    alternates: { canonical: '/' },
    openGraph: {
      locale: siteLocale.openGraph,
      type: 'website',
      title,
      description,
      url: absoluteUrl('/'),
      siteName: brand.name,

      images: image ? [image] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: image ? [image.url] : [],
    },
  }
}

export default async function HomePage() {
  const brand = await getSiteIdentity()
  if (!brand.readerTheme && installationReader) return <installationReader.Home />
  return <ReaderHome brand={brand} />
}
