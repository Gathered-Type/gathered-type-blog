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
import { ThemeProvider } from 'next-themes'
import { Fragment } from 'react'
import './styles.css'
import '@/site-pack/generated/fonts.css'
import '@/site-pack/generated/theme.css'
import '@fontsource-variable/newsreader'
import '@fontsource-variable/newsreader/wght-italic.css'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/public-sans'
import '@fontsource-variable/literata'
import '@fontsource-variable/literata/wght-italic.css'
import '@fontsource-variable/source-sans-3'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/archivo'
import '@fontsource-variable/figtree'
import '@fontsource-variable/kantumruy-pro'
import '@fontsource-variable/noto-serif-khmer'
import '@fontsource-variable/noto-sans-khmer'
import '@fontsource/hanuman/400.css'
import '@fontsource/hanuman/700.css'
import '@fontsource/koh-santepheap/400.css'
import '@fontsource/koh-santepheap/700.css'
import '@/themes/base.css'
import '@/themes/journal/theme.css'
import '@/themes/desk/theme.css'
import '@/themes/reading-room/theme.css'
import '@/themes/open-bible/theme.css'
import '@/themes/notebook/theme.css'
import '@/themes/landscape/theme.css'
import '@/themes/clear/theme.css'
import { fontClassName } from '@/site-pack/generated/fonts'

// Build-time read so the gaId is inlined into the bundle and the analytics
// snippet doesn't ship when the env var is missing (avoids dev pageviews
// polluting production data and skips the network requests entirely on
// unconfigured branches).
const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const image = defaultOgImage(brand)
  const title = brand.usePack ? (sitePack.title ?? brand.name) : brand.name
  const description = brand.usePack
    ? (sitePack.description ?? brand.description)
    : brand.description
  return {
    // Default title used by routes without their own metadata; post/page/list
    // routes pass an already-branded string (`X - Site name`) via seoTitle()
    // so we don't apply a template here (would double the brand suffix).
    title,
    description,
    metadataBase: process.env.NEXT_PUBLIC_SERVER_URL
      ? new URL(process.env.NEXT_PUBLIC_SERVER_URL)
      : undefined,
    icons:
      brand.fixedCard || (!brand.logo && brand.bundledBrand)
        ? sitePack.icons
        : brand.logo
          ? { icon: brand.logo, apple: brand.logo }
          : {},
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
  const appearance = brand.readerTheme
    ? {
        '--reader-custom':
          brand.accent?.toLowerCase() === sitePack.storedAccent.toLowerCase()
            ? undefined
            : brand.accent,
      }
    : { '--editorial-accent': brand.accent }
  const Provider = brand.readerTheme ? ThemeProvider : Fragment
  return (
    <html
      lang={siteLocale.tag}
      className={fontClassName}
      dir={
        sitePack.preserveReaderFormatting && siteLocale.direction === 'ltr'
          ? undefined
          : siteLocale.direction
      }
      data-reader-theme={brand.readerTheme ?? undefined}
      style={appearance as React.CSSProperties}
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
        <Provider
          {...(brand.readerTheme
            ? {
                attribute: 'class' as const,
                storageKey: sitePack.storageNamespace + '-reader-appearance',
                disableTransitionOnChange: true,
              }
            : {})}
        >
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
        </Provider>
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
