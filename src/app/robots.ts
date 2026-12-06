import type { MetadataRoute } from 'next'

import { absoluteUrl, siteUrl } from '@/lib/site-origin'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/api/'],
    },
    sitemap: absoluteUrl('/sitemap.xml'),
    host: siteUrl,
  }
}
