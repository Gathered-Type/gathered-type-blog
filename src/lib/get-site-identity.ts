import { hasInstallationReader } from '../site-pack/generated/reader-settings'
import { resolveReaderTheme } from '../themes/settings'
import config from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

import { sitePack } from '../site-pack'
import { resolveSiteIdentity } from './site-identity'

export const getSiteIdentity = cache(async () => {
  const payload = await getPayload({ config })
  const settings = await payload.findGlobal({ slug: 'siteSettings', depth: 1 })
  const readerTheme = resolveReaderTheme(settings.readerTheme, hasInstallationReader)
  return {
    readerTheme,
    showImages: !readerTheme || settings.showFeaturedImages !== false,
    showViews: !readerTheme || settings.showViewCounts !== false,
    showAuthor: !readerTheme || settings.showAuthorBox !== false,
    showDuration: !readerTheme || settings.showReadingTime !== false,
    showRankings: settings.showRankings !== false,
    ...resolveSiteIdentity(settings),
    articleContact: settings.articleContact,
    showNewsletter:
      (!readerTheme || settings.showNewsletter !== false) &&
      (Boolean(sitePack.newsletterHost) ||
        Boolean(
          process.env.GHOST_MEMBERS_HOST &&
          process.env.GHOST_MEMBERS_ORIGIN_IP &&
          process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
          process.env.TURNSTILE_SECRET_KEY,
        )),
  }
})
