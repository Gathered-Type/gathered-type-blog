import { installationMessage } from '@/i18n/installation'
import { sitePack } from '@/site-pack'
import { siteLocale } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { Metadata } from 'next'
import { DownloadGateProvider } from '@/components/books/download-gate'
import { DeferredAnalytics } from '@/components/deferred-analytics'
import { WebVitals } from '@/components/web-vitals'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { serializeJsonLd, websiteJsonLd } from '@/lib/jsonld'
import { defaultOgImage } from '@/lib/seo'
import { getDownloadGateSettings } from '@/lib/deployment'
import './styles.css'
import '@/site-pack/generated/fonts.css'
import '@/site-pack/generated/theme.css'
import { fontClassName } from '@/site-pack/generated/fonts'

// Build-time read so the gaId is inlined into the bundle and the analytics
// snippet doesn't ship when the env var is missing (avoids dev pageviews
// polluting production data and skips the network requests entirely on
// unconfigured branches).
const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const image = defaultOgImage(brand)
  const title = brand.usePack ? sitePack.title ?? brand.name : brand.name
  const description = brand.usePack ? sitePack.description ?? brand.description : brand.description
  return {
    // Default title used by routes without their own metadata; post/page/list
    // routes pass an already-branded string (`X - Site name`) via seoTitle()
    // so we don't apply a template here (would double the brand suffix).
    title,
    description,
    metadataBase: process.env.NEXT_PUBLIC_SERVER_URL
      ? new URL(process.env.NEXT_PUBLIC_SERVER_URL)
      : undefined,
    icons: brand.fixedCard || (!brand.logo && brand.bundledBrand)
      ? sitePack.icons
      : brand.logo ? { icon: brand.logo, apple: brand.logo } : {},
    // Site-wide OG defaults. Pages that set their own `openGraph` (posts,
    // articles) override these entirely — but routes that don't define
    // metadata of their own (homepage, list pages) inherit this fallback so
    // every share card has an image.
    openGraph: {
      locale: siteLocale.openGraph,
      siteName: brand.name,
      title,
      description,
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

// Origin of the R2-backed media host, derived
// from R2_PUBLIC_URL so it tracks per-environment. Used to warm the connection
// to the media host: every LCP image (post hero AND the first body image on
// hero-less posts) loads from here cross-origin, so without a preconnect the
// browser pays a cold DNS+TCP+TLS handshake right when it needs the LCP pixel —
// expensive on high-latency mobile connections.
function mediaPreconnectOrigin(): string | null {
  try {
    return process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL).origin : null
  } catch {
    return null
  }
}

export default async function FrontendLayout({ children }: { children: React.ReactNode }) {
  const brand = await getSiteIdentity()
  const mediaOrigin = mediaPreconnectOrigin()
  return (
    <html
      lang={siteLocale.tag}
      className={fontClassName}
      dir={sitePack.preserveReaderFormatting && siteLocale.direction === 'ltr' ? undefined : siteLocale.direction}
      style={brand.accent ? { '--editorial-accent': brand.accent } as React.CSSProperties : undefined}
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col">
        {/* React hoists these to <head>. preconnect warms TCP+TLS; dns-prefetch
            is the fallback for engines that ignore preconnect. */}
        {mediaOrigin && <link rel="preconnect" href={mediaOrigin} />}
        {mediaOrigin && <link rel="dns-prefetch" href={mediaOrigin} />}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd(brand)) }}
        />
        <SiteHeader />
        <main className="flex-1">
          <DownloadGateProvider
            siteName={brand.localName}
            settings={getDownloadGateSettings()}
            organizationLabel={installationMessage('organizationOptional')}
          >
            {children}
          </DownloadGateProvider>
        </main>
        <SiteFooter />
      </body>
      {/* `@next/third-parties/google` injects gtag.js and wires up
          route-change pageview events automatically. We mount it through
          DeferredAnalytics so gtag.js loads after LCP or when idle instead of
          being preloaded into the critical path where it starves the hero
          image. See src/components/deferred-analytics.tsx. */}
      {GA_MEASUREMENT_ID && <DeferredAnalytics gaId={GA_MEASUREMENT_ID} />}
      {/* Reports real-user Core Web Vitals to GA4 (gated on GA being set).
          See src/components/web-vitals.tsx. */}
      {GA_MEASUREMENT_ID && <WebVitals />}
    </html>
  )
}
