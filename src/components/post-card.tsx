import Link from 'next/link'
import type { ReactNode } from 'react'
import { message } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import { getSiteIdentity } from '@/lib/get-site-identity'
import type { PostCardCounters } from '@/lib/post-card-counters'
import { installationReader } from '@/site-pack/generated/reader'
import { toStory } from '@/themes/story'

export type PostCardPost = {
  categories?: unknown
  counters?: PostCardCounters
  excerpt?: null | string
  featuredImage?: unknown
  flags?: {
    isFeatured?: boolean | null
    isHot?: boolean | null
    isPopular?: boolean | null
    isTrending?: boolean | null
  } | null
  id: number | string
  postFormat?: null | string
  publishedAt?: null | string
  slug?: null | string
  title?: null | string
}

type PostCardVariant = 'grid' | 'list'

export type CardProps = {
  post: PostCardPost
  variant?: PostCardVariant
  titleSlot?: ReactNode
  excerptSlot?: ReactNode
}

export async function PostCard(props: CardProps) {
  if (!props.post.slug) return null
  const brand = await getSiteIdentity()
  if (!brand.readerTheme && installationReader) return <installationReader.Card {...props} />
  const item = toStory(props.post, brand)
  return (
    <article className="reader-card" data-layout={props.variant ?? 'grid'}>
      <Link href={item.href}>
        {item.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img {...item.image} loading="lazy" sizes="(max-width: 700px) 95vw, 32vw" />
        )}
        <div>
          <div className="reader-meta">
            {item.categories[0] && (
              <span {...contentLanguageAttributes}>{item.categories[0].label}</span>
            )}
            {item.date && <time dateTime={item.publishedAt}>{item.date}</time>}
            {item.views && <span>{message('viewCount', item.views)}</span>}
          </div>
          <h2 {...contentLanguageAttributes}>{props.titleSlot ?? item.title}</h2>
          {(props.excerptSlot || item.excerpt) && (
            <p {...contentLanguageAttributes}>{props.excerptSlot ?? item.excerpt}</p>
          )}
        </div>
      </Link>
    </article>
  )
}
