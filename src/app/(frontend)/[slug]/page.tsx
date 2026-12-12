import { routeOpenGraphLocale, contentLanguageAttributes } from '@/i18n/locale'
import { message } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import config from '@payload-config'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { CdnImage as Image } from '@/components/cdn-image'
import { installationReader } from '@/site-pack/generated/reader'
import { layouts } from '@/themes'
import { toStory, outline } from '@/themes/story'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload, type Where } from 'payload'
import { cache } from 'react'

import { ArticleDownloads } from '@/components/article-downloads'
import { CommentSection, type PublicComment } from '@/components/comment-section'
import { PostContent } from '@/components/post-content'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PostCard, type PostCardPost } from '@/components/post-card'
import { PostViewBeacon } from '@/components/post-view-beacon'
import { ReactionBar } from '@/components/reaction-bar'
import { ShareButtons } from '@/components/share-buttons'
import { VoteBox } from '@/components/vote-box'
import { listArticleDownloads } from '@/lib/article-downloads'
import {
  authorNames,
  mediaAlt,
  mediaDimensions,
  mediaSrcSet,
  mediaUrl,
  relationDocs,
} from '@/lib/content'
import { blogPostingJsonLd, breadcrumbJsonLd, serializeJsonLd } from '@/lib/jsonld'
import { attachPostCardCounters } from '@/lib/post-card-counters'
import { defaultOgImage, seoTitle } from '@/lib/seo'
import { formatNumber } from '@/lib/utils'
import { absoluteUrl } from '@/lib/site-origin'
import { decodeRouteSlug, authorPath, pagePath, postPath, tagPath } from '@/lib/urls'

type Props = {
  params: Promise<{ slug: string }>
}

// ISR: render published posts/pages statically and serve them from cache for a
// fast TTFB, instead of running the full Payload query + render on every
// request. Pages regenerate on-demand the moment content changes — the Posts
// and Comments collection hooks call revalidatePath (see src/lib/revalidate.ts)
// — and at most hourly as a safety net.
//
// draftMode() below still works: a request carrying the `__prerender_bypass`
// cookie (an editor previewing via the secured /preview route) bypasses the
// static cache and renders the draft dynamically, while the public gets the
// cached page. Draft mode is designed to coexist with static generation.
export const revalidate = 3600
export const dynamicParams = true
export async function generateStaticParams() {
  // Return [] so each slug is generated on its first request and then cached,
  // without prerendering the full archive at build time.
  return []
}

type PostAuthor = {
  bio?: null | string
  email?: null | string
  id?: number | string
  name?: null | string
  slug?: null | string
  website?: null | string
}

type GalleryMedia = {
  alt?: null | string
  filename?: null | string
  id?: number | string
  sizes?: Record<string, { height?: null | number; url?: null | string; width?: null | number }>
  url?: null | string
}

type PostSettings = {
  commentsEnabled?: boolean | null
  sharePlacement?: 'both' | 'bottom' | 'top' | null
  showDontMiss?: boolean | null
  showMoreFromCategory?: boolean | null
  showPreviousNext?: boolean | null
  showReactions?: boolean | null
  showRelatedPosts?: boolean | null
  showShareButtons?: boolean | null
  showVoting?: boolean | null
}

type SelectedComment = {
  authorName?: unknown
  authorUrl?: unknown
  byStaff?: unknown
  content?: unknown
  createdAt?: unknown
  id: number | string
  parent?: unknown
}

const defaultPostSettings: Required<PostSettings> = {
  commentsEnabled: true,
  sharePlacement: 'top',
  showDontMiss: true,
  showMoreFromCategory: true,
  showPreviousNext: true,
  showReactions: true,
  showRelatedPosts: true,
  showShareButtons: true,
  showVoting: true,
}

const findPage = cache(async function findPage(slug: string, draft: boolean) {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'pages',
    where: draft
      ? { slug: { equals: slug } }
      : {
          and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }],
        },
    draft,
    limit: 1,
    depth: 1,
    overrideAccess: draft,
  })

  return docs[0] || null
})

const findPost = cache(async function findPost(slug: string, draft: boolean) {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'posts',
    where: draft
      ? { slug: { equals: slug } }
      : {
          and: [
            { slug: { equals: slug } },
            { _status: { equals: 'published' } },
            { publishedAt: { less_than_equal: new Date().toISOString() } },
          ],
        },
    draft,
    limit: 1,
    depth: 2,
    populate: {
      users: {
        bio: true,
        email: true,
        name: true,
        slug: true,
        website: true,
      },
    },
    overrideAccess: draft,
  })

  return docs[0] || null
})

const findPostSettings = cache(async function findPostSettings(): Promise<Required<PostSettings>> {
  const payload = await getPayload({ config })

  try {
    const settings = (await payload.findGlobal({
      slug: 'postSettings',
      depth: 0,
    } as never)) as PostSettings

    return {
      commentsEnabled: settings.commentsEnabled !== false,
      sharePlacement: settings.sharePlacement || defaultPostSettings.sharePlacement,
      showDontMiss: settings.showDontMiss !== false,
      showMoreFromCategory: settings.showMoreFromCategory !== false,
      showPreviousNext: settings.showPreviousNext !== false,
      showReactions: settings.showReactions !== false,
      showRelatedPosts: settings.showRelatedPosts !== false,
      showShareButtons: settings.showShareButtons !== false,
      showVoting: settings.showVoting !== false,
    }
  } catch {
    return defaultPostSettings
  }
})

async function findPostCounters(postId: string | number) {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'post-counters',
    where: {
      post: {
        equals: postId,
      },
    },
    limit: 1,
    depth: 0,
  })

  return docs[0] || null
}

async function findApprovedComments(postId: string | number): Promise<PublicComment[]> {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'comments',
    where: {
      and: [
        {
          post: {
            equals: postId,
          },
        },
        {
          approved: {
            equals: true,
          },
        },
      ],
    },
    limit: 100,
    depth: 0,
    sort: 'createdAt',
    select: {
      authorName: true,
      authorUrl: true,
      byStaff: true,
      content: true,
      createdAt: true,
      id: true,
      parent: true,
    },
  })

  return (docs as SelectedComment[]).map((comment) => ({
    authorName: typeof comment.authorName === 'string' ? comment.authorName : 'Anonymous',
    authorUrl: typeof comment.authorUrl === 'string' ? comment.authorUrl : null,
    byStaff: comment.byStaff === true,
    content: typeof comment.content === 'string' ? comment.content : '',
    createdAt: typeof comment.createdAt === 'string' ? comment.createdAt : undefined,
    id: comment.id,
    parent:
      typeof comment.parent === 'number' ||
      typeof comment.parent === 'string' ||
      (comment.parent && typeof comment.parent === 'object')
        ? (comment.parent as PublicComment['parent'])
        : null,
  }))
}

async function findRelatedPosts(post: {
  categories?: unknown
  id: number | string
  tags?: unknown
}) {
  const categoryIds = relationDocs(post.categories)
    .map((category) => category.id)
    .filter((id): id is number | string => typeof id === 'number' || typeof id === 'string')
  const tagIds = relationDocs(post.tags)
    .map((tag) => tag.id)
    .filter((id): id is number | string => typeof id === 'number' || typeof id === 'string')

  if (categoryIds.length === 0 && tagIds.length === 0) return []

  const payload = await getPayload({ config })
  const publishedBase: Where[] = [
    { id: { not_equals: post.id } },
    { _status: { equals: 'published' } },
    { publishedAt: { less_than_equal: new Date().toISOString() } },
  ]
  const select = {
    categories: true,
    excerpt: true,
    featuredImage: true,
    flags: true,
    postFormat: true,
    publishedAt: true,
    slug: true,
    title: true,
  } as const
  const LIMIT = 3

  // Prefer posts that share a specific tag before filling slots from the category.
  const tagMatches: PostCardPost[] =
    tagIds.length > 0
      ? ((
          await payload.find({
            collection: 'posts',
            where: {
              and: [...publishedBase, { or: tagIds.map((id) => ({ tags: { contains: id } })) }],
            },
            sort: '-publishedAt',
            limit: LIMIT,
            depth: 1,
            select,
          })
        ).docs as PostCardPost[])
      : []

  if (tagMatches.length >= LIMIT || categoryIds.length === 0) {
    return tagMatches.slice(0, LIMIT)
  }

  // Second pass — fill any remaining slots from same-category posts, skipping
  // anything already pulled in by the tag query.
  const exclude = new Set<string>([String(post.id), ...tagMatches.map((doc) => String(doc.id))])
  const categoryFill = await payload.find({
    collection: 'posts',
    where: {
      and: [
        ...publishedBase,
        { id: { not_in: Array.from(exclude).join(',') } },
        { or: categoryIds.map((id) => ({ categories: { contains: id } })) },
      ],
    },
    sort: '-publishedAt',
    limit: LIMIT - tagMatches.length,
    depth: 1,
    select,
  })

  return [...tagMatches, ...(categoryFill.docs as PostCardPost[])].slice(0, LIMIT)
}

async function findMoreFromCategory(post: {
  categories?: unknown
  id: number | string
}): Promise<{ categoryName: string; posts: PostCardPost[] } | null> {
  const category = relationDocs(post.categories).find(
    (item) => typeof item.id === 'number' || typeof item.id === 'string',
  )

  if (!category?.id) return null

  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'posts',
    where: {
      and: [
        {
          id: {
            not_equals: post.id,
          },
        },
        {
          _status: {
            equals: 'published',
          },
        },
        {
          publishedAt: {
            less_than_equal: new Date().toISOString(),
          },
        },
        {
          categories: {
            contains: category.id,
          },
        },
      ],
    },
    sort: '-publishedAt',
    limit: 8,
    depth: 1,
    select: {
      categories: true,
      excerpt: true,
      featuredImage: true,
      flags: true,
      postFormat: true,
      publishedAt: true,
      slug: true,
      title: true,
    },
  })

  return {
    categoryName: category.name || 'this category',
    posts: docs as PostCardPost[],
  }
}

async function findDontMissPosts(postId: number | string) {
  const payload = await getPayload({ config })
  const baseWhere: Where[] = [
    {
      id: {
        not_equals: postId,
      },
    },
    {
      _status: {
        equals: 'published',
      },
    },
    {
      publishedAt: {
        less_than_equal: new Date().toISOString(),
      },
    },
  ]
  const select = {
    categories: true,
    featuredImage: true,
    flags: true,
    postFormat: true,
    publishedAt: true,
    slug: true,
    title: true,
  } as const
  const featured = await payload.find({
    collection: 'posts',
    where: {
      and: [
        ...baseWhere,
        {
          or: [
            { 'flags.isFeatured': { equals: true } },
            { 'flags.isHot': { equals: true } },
            { 'flags.isPopular': { equals: true } },
            { 'flags.isTrending': { equals: true } },
          ],
        },
      ],
    },
    sort: '-publishedAt',
    limit: 4,
    depth: 1,
    select,
  })

  if (featured.docs.length >= 3) return featured.docs as PostCardPost[]

  const fallback = await payload.find({
    collection: 'posts',
    where: {
      and: baseWhere,
    },
    sort: '-publishedAt',
    limit: 4,
    depth: 1,
    select,
  })

  const seen = new Set<string>()
  return [...(featured.docs as PostCardPost[]), ...(fallback.docs as PostCardPost[])]
    .filter((fallbackPost) => {
      const key = String(fallbackPost.id)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, 4)
}

async function findAdjacentPosts(post: {
  id: number | string
  publishedAt?: null | string
}): Promise<{ nextPost: PostCardPost | null; previousPost: PostCardPost | null }> {
  if (!post.publishedAt) {
    return { nextPost: null, previousPost: null }
  }

  const payload = await getPayload({ config })
  const publishedBase: Where[] = [
    {
      id: {
        not_equals: post.id,
      },
    },
    {
      _status: {
        equals: 'published',
      },
    },
    {
      publishedAt: {
        less_than_equal: new Date().toISOString(),
      },
    },
  ]

  const [previous, next] = await Promise.all([
    payload.find({
      collection: 'posts',
      where: {
        and: [
          ...publishedBase,
          {
            publishedAt: {
              less_than: post.publishedAt,
            },
          },
        ],
      },
      sort: '-publishedAt',
      limit: 1,
      depth: 0,
      select: {
        slug: true,
        title: true,
      },
    }),
    payload.find({
      collection: 'posts',
      where: {
        and: [
          ...publishedBase,
          {
            publishedAt: {
              greater_than: post.publishedAt,
            },
          },
        ],
      },
      sort: 'publishedAt',
      limit: 1,
      depth: 0,
      select: {
        slug: true,
        title: true,
      },
    }),
  ])

  return {
    nextPost: (next.docs[0] as PostCardPost | undefined) || null,
    previousPost: (previous.docs[0] as PostCardPost | undefined) || null,
  }
}

function numeric(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function relationIDs(value: unknown) {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      if (typeof item === 'number' || typeof item === 'string') return item
      if (item && typeof item === 'object' && 'id' in item) {
        const id = item.id
        return typeof id === 'number' || typeof id === 'string' ? id : null
      }
      return null
    })
    .filter((id): id is number | string => id !== null)
}

function externalUrl(value?: null | string) {
  if (!value) return null

  try {
    const url = new URL(value.startsWith('http') ? value : `https://${value}`)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

function fieldString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function videoEmbedUrl(value: unknown) {
  if (!value || typeof value !== 'object') return null

  const rawUrl = fieldString((value as { url?: unknown }).url)
  if (!rawUrl) return null

  try {
    const url = new URL(rawUrl)
    const hostname = url.hostname.replace(/^www\./, '')

    if (hostname === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0]
      return id ? `https://www.youtube.com/embed/${id}` : null
    }

    if (hostname === 'youtube.com' || hostname === 'm.youtube.com') {
      const watchId = url.searchParams.get('v')
      const pathParts = url.pathname.split('/').filter(Boolean)
      const pathId =
        pathParts[0] === 'embed' || pathParts[0] === 'shorts' ? pathParts[1] : undefined
      const id = watchId || pathId
      return id ? `https://www.youtube.com/embed/${id}` : null
    }

    if (hostname === 'vimeo.com') {
      const id = url.pathname.split('/').filter(Boolean)[0]
      return id ? `https://player.vimeo.com/video/${id}` : null
    }

    if (hostname === 'player.vimeo.com') {
      const pathParts = url.pathname.split('/').filter(Boolean)
      const id = pathParts[0] === 'video' ? pathParts[1] : undefined
      return id ? `https://player.vimeo.com/video/${id}` : null
    }
  } catch {
    return null
  }

  return null
}

type VideoEmbedBlockFields = {
  blockType: 'videoEmbed'
  caption?: null | string
  provider?: null | 'youtube' | 'vimeo' | 'facebook' | 'other'
  url?: null | string
  videoId?: null | string
}

function videoEmbedSrcFromBlock(fields: VideoEmbedBlockFields): null | string {
  if (fields.provider === 'youtube' && fields.videoId) {
    return `https://www.youtube.com/embed/${fields.videoId}`
  }
  if (fields.provider === 'vimeo' && fields.videoId) {
    return `https://player.vimeo.com/video/${fields.videoId}`
  }
  return videoEmbedUrl({ url: fields.url })
}

function extractLeadingVideoBlock(content: unknown): {
  block: null | VideoEmbedBlockFields
  remaining: unknown
} {
  if (!content || typeof content !== 'object') return { block: null, remaining: content }
  const root = (content as { root?: { children?: unknown[] } }).root
  if (!root?.children || root.children.length === 0) return { block: null, remaining: content }
  const first = root.children[0] as { fields?: VideoEmbedBlockFields; type?: string } | undefined
  if (first?.type !== 'block' || first.fields?.blockType !== 'videoEmbed') {
    return { block: null, remaining: content }
  }
  // Only lift when we can actually render the iframe — otherwise leave the
  // block in place so the in-content fallback link still appears.
  if (!videoEmbedSrcFromBlock(first.fields)) {
    return { block: null, remaining: content }
  }
  return {
    block: first.fields,
    remaining: {
      ...(content as object),
      root: {
        ...root,
        children: root.children.slice(1),
      },
    },
  }
}

async function findGalleryMedia(value: unknown) {
  const populated = relationDocs<GalleryMedia>(value).filter((item) => mediaUrl(item, 'card'))
  if (populated.length > 0) return populated

  const ids = relationIDs(value)
  if (ids.length === 0) return []

  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'media',
    where: {
      id: {
        in: ids.join(','),
      },
    },
    depth: 0,
    limit: ids.length,
    pagination: false,
    select: {
      alt: true,
      filename: true,
      sizes: true,
      url: true,
    },
  })
  const byId = new Map((docs as GalleryMedia[]).map((item) => [String(item.id), item]))

  return ids.map((id) => byId.get(String(id))).filter((item): item is GalleryMedia => Boolean(item))
}

function AuthorInfo({ authors }: { authors: PostAuthor[] }) {
  if (authors.length === 0) return null

  return (
    <section className="mt-10 border-y border-border/60 py-6" aria-labelledby="author-heading">
      <h2 id="author-heading" className="font-sans text-sm font-semibold uppercase tracking-wide">
        {authors.length > 1 ? message('aboutAuthor') : message('aboutAuthor')}
      </h2>
      <div className="mt-5 space-y-5">
        {authors.map((author) => {
          const name = author.name || author.email || message('author')
          const website = externalUrl(author.website)

          return (
            <div key={author.id || author.slug || name} className="font-sans">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {author.slug ? (
                  <Link
                    href={authorPath(author.slug)}
                    className="text-base font-semibold transition-colors hover:text-primary"
                  >
                    {name}
                  </Link>
                ) : (
                  <span className="text-base font-semibold">{name}</span>
                )}
                {website && (
                  <a
                    href={website}
                    rel="noreferrer"
                    target="_blank"
                    className="text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
                  >
                    {message('website')}
                  </a>
                )}
              </div>
              {author.bio && (
                <p className="mt-2 max-w-prose text-sm leading-6 text-muted-foreground">
                  {author.bio}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function FeaturedVideo({ video }: { video: unknown }) {
  const embedUrl = videoEmbedUrl(video)
  if (!embedUrl) return null

  return (
    <figure className="mt-10 stagger-in stagger-in-delay-2">
      <div className="relative aspect-video overflow-hidden rounded-md bg-foreground">
        <iframe
          src={embedUrl}
          title={message('featuredVideo')}
          className="absolute inset-0 size-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      </div>
    </figure>
  )
}

function HeroBodyVideo({ block }: { block: VideoEmbedBlockFields }) {
  const src = videoEmbedSrcFromBlock(block)
  if (!src) return null
  const caption = fieldString(block.caption)

  return (
    <figure className="post-featured-figure stagger-in stagger-in-delay-2">
      <div className="relative aspect-video overflow-hidden rounded-md bg-foreground">
        <iframe
          src={src}
          title={caption || message('video')}
          className="absolute inset-0 size-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      </div>
      {caption && <figcaption className="post-featured-caption">{caption}</figcaption>}
    </figure>
  )
}

function GallerySection({ items }: { items: GalleryMedia[] }) {
  if (items.length === 0) return null

  return (
    <section className="mt-10" aria-label={message('articleImage')}>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item, index) => {
          const image = mediaUrl(item, 'card')
          if (!image) return null

          return (
            <figure key={item.id || image} className={index === 0 ? 'sm:col-span-2' : undefined}>
              <div className="relative aspect-video overflow-hidden rounded-sm bg-muted">
                <Image
                  src={image}
                  alt={mediaAlt(item)}
                  fill
                  sizes={
                    index === 0
                      ? '(min-width: 1024px) 672px, calc(100vw - 48px)'
                      : '(min-width: 1024px) 330px, calc(100vw - 48px)'
                  }
                  className="object-cover"
                />
              </div>
            </figure>
          )
        })}
      </div>
    </section>
  )
}

function ExternalLinkCallout({ link }: { link: unknown }) {
  if (!link || typeof link !== 'object') return null

  const data = link as {
    ctaLabel?: null | string
    displayDomain?: null | string
    nofollow?: boolean | null
    openInNewTab?: boolean | null
    url?: null | string
  }
  const href = externalUrl(data.url)
  if (!href) return null

  let hostname = fieldString(data.displayDomain)
  if (!hostname) {
    try {
      hostname = new URL(href).hostname.replace(/^www\./, '')
    } catch {
      hostname = null
    }
  }

  const opensNewTab = data.openInNewTab !== false

  return (
    <aside className="mt-8 border-y border-border/70 py-5 font-sans" aria-label={message('externalLink')}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {message('link')}
      </p>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-base font-semibold text-foreground">{hostname || message('externalSource')}</p>
          <p className="mt-1 truncate text-sm text-muted-foreground">{href}</p>
        </div>
        <a
          href={href}
          target={opensNewTab ? '_blank' : undefined}
          rel={data.nofollow ? 'nofollow noreferrer' : 'noreferrer'}
          className="inline-flex shrink-0 items-center justify-center rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {fieldString(data.ctaLabel) || message('visitLink')}
        </a>
      </div>
    </aside>
  )
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = await getSiteIdentity()
  const { slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const { isEnabled: isDraftMode } = await draftMode()
  const page = await findPage(slug, isDraftMode)

  const fallbackOg = defaultOgImage(brand)

  if (page) {
    // Pages have no excerpt field, so their only per-page description comes
    // from the SEO plugin's "SEO" tab. Honor the meta title/description when an
    // editor set them; otherwise the layout's sitewide description applies.
    const metaTitle = typeof page.meta?.title === 'string' ? page.meta.title.trim() : ''
    const metaDescription =
      typeof page.meta?.description === 'string' ? page.meta.description.trim() : ''
    const description = metaDescription || undefined

    return {
      title: metaTitle || seoTitle(page.title, brand.name),
      description,
      alternates: { canonical: pagePath(page.slug) },
      openGraph: {
        locale: routeOpenGraphLocale,
        title: page.title,
        description,
        url: pagePath(page.slug),
        siteName: brand.name,
        images: fallbackOg ? [fallbackOg] : [],
      },
      twitter: {
        card: 'summary_large_image',
        title: page.title,
        description,
        images: fallbackOg ? [fallbackOg.url] : [],
      },
    }
  }

  const post = await findPost(slug, isDraftMode)
  if (!post) return {}

  // For social shares, prefer the SEO plugin's meta.image when set (authors can
  // pick a share-specific crop); otherwise fall back to the post's featuredImage.
  // Posts with neither fall back to the site-wide default OG image so every
  // shared link still gets a banner card on Facebook/Twitter/Slack/etc.
  const ogImageSource = post.meta?.image ?? post.featuredImage
  const sourceImage = mediaUrl(ogImageSource)
  const sourceImageDimensions = mediaDimensions(ogImageSource)
  const ogImage = sourceImage
    ? {
        url: absoluteUrl(sourceImage),
        alt: mediaAlt(ogImageSource),
        ...sourceImageDimensions,
      }
    : fallbackOg
  const names = authorNames(post.authors)
  // The SEO plugin lets editors hand-write a meta title/description in the
  // admin "SEO" tab. Honor those when set; otherwise fall back to the branded
  // post title and the (auto-filled) excerpt.
  const metaTitle = typeof post.meta?.title === 'string' ? post.meta.title.trim() : ''
  const metaDescription =
    typeof post.meta?.description === 'string' ? post.meta.description.trim() : ''
  const geoDescription =
    typeof post.geoDescription === 'string' ? post.geoDescription.trim() : ''
  const description = metaDescription || post.excerpt || undefined

  return {
    title: metaTitle || seoTitle(post.title, brand.name),
    description,
    other: geoDescription ? { abstract: geoDescription } : undefined,
    alternates: { canonical: postPath(post.slug) },
    openGraph: {
      locale: routeOpenGraphLocale,
      type: 'article',
      title: post.title,
      description,
      url: postPath(post.slug),
      siteName: brand.name,
      publishedTime: post.publishedAt || undefined,
      modifiedTime: post.updatedAt || undefined,
      authors: names.length > 0 ? names : undefined,
      images: ogImage ? [ogImage] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description,
      images: ogImage ? [ogImage.url] : [],
    },
  }
}

export default async function RootContentPage({ params }: Props) {
  const { slug: segment } = await params
  const slug = decodeRouteSlug(segment)
  const { isEnabled: isDraftMode } = await draftMode()
  const page = await findPage(slug, isDraftMode)

  if (page) {
    return (
      <article className="editorial-shell mx-auto max-w-3xl py-16 xl:max-w-4xl">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(
              breadcrumbJsonLd([
                { name: message('home'), url: absoluteUrl('/') },
                { name: page.title, url: absoluteUrl(pagePath(page.slug)) },
              ]),
            ),
          }}
        />
        <Breadcrumbs items={[{ href: '/', label: message('home') }, { label: page.title }]} />
        <header className="stagger-in">
          <h1
            {...contentLanguageAttributes}
            className="max-w-3xl text-[2.15rem] font-normal leading-[1.16] sm:text-[2.65rem] xl:text-[3rem] 2xl:text-[3.4rem]"
          >
            {page.title}
          </h1>
        </header>
        {page.content && (
          <div
            {...contentLanguageAttributes}
            className="mt-10 stagger-in stagger-in-delay-1 prose-article"
          >
            <PostContent data={page.content} />
          </div>
        )}
      </article>
    )
  }

  const [post, postSettings] = await Promise.all([findPost(slug, isDraftMode), findPostSettings()])
  if (!post) notFound()

  const brand = await getSiteIdentity()
  const image = brand.showImages && mediaUrl(post.featuredImage)
  // Hero LCP: serve Payload's pre-generated 16:9 R2 variants straight from the
  // CDN edge to avoid image processing on cache misses at the origin.
  const heroImage = mediaSrcSet(post.featuredImage, [
    { size: 'card', width: 640 },
    { size: 'heroLg', width: 1280 },
    { size: 'feature', width: 1920 },
  ])
  const authors = relationDocs<PostAuthor>(post.authors)
  const categories = relationDocs(post.categories)
  const tags = relationDocs(post.tags)
  const showTopShare =
    postSettings.showShareButtons &&
    (postSettings.sharePlacement === 'top' || postSettings.sharePlacement === 'both')
  const showBottomShare =
    postSettings.showShareButtons &&
    (postSettings.sharePlacement === 'bottom' || postSettings.sharePlacement === 'both')
  const [
    counters,
    comments,
    relatedPosts,
    adjacentPosts,
    moreFromCategory,
    dontMissPosts,
    galleryMedia,
    downloads,
  ] = await Promise.all([
    findPostCounters(post.id),
    postSettings.commentsEnabled ? findApprovedComments(post.id) : Promise.resolve([]),
    postSettings.showRelatedPosts ? findRelatedPosts(post) : Promise.resolve([]),
    postSettings.showPreviousNext
      ? findAdjacentPosts(post)
      : Promise.resolve({ nextPost: null, previousPost: null }),
    postSettings.showMoreFromCategory ? findMoreFromCategory(post) : Promise.resolve(null),
    postSettings.showDontMiss ? findDontMissPosts(post.id) : Promise.resolve([]),
    findGalleryMedia(post.gallery),
    listArticleDownloads(post.id),
  ])
  const viewsTotal = numeric(counters?.viewsTotal)
  const commentsTotal = numeric(counters?.commentsTotal)
  const sharesTotal = numeric(counters?.sharesTotal)
  const votesScoreTotal = numeric(counters?.votesScoreTotal)
  const canonicalUrl = absoluteUrl(postPath(post.slug))
  const structuredDataPost = {
    authors: post.authors,
    excerpt: typeof post.excerpt === 'string' ? post.excerpt : null,
    featuredImage: post.featuredImage,
    geoDescription: typeof post.geoDescription === 'string' ? post.geoDescription : null,
    publishedAt: typeof post.publishedAt === 'string' ? post.publishedAt : null,
    slug: typeof post.slug === 'string' ? post.slug : null,
    title: typeof post.title === 'string' ? post.title : null,
    updatedAt: typeof post.updatedAt === 'string' ? post.updatedAt : null,
  }
  const hasFeaturedVideo = Boolean(videoEmbedUrl(post.featuredVideo))
  // A featured video can also appear as the first block in the body.
  // Extract the leading block to decide where to render it:
  //   - no featuredVideo → promote the popped block to hero position
  //   - featuredVideo matches popped block → drop the popped block entirely
  //   - featuredVideo differs from popped block → keep both videos
  const extracted = extractLeadingVideoBlock(post.content)
  const leadingBodyVideoSrc = extracted.block ? videoEmbedSrcFromBlock(extracted.block) : null
  const featuredVideoSrc = videoEmbedUrl(post.featuredVideo)
  const duplicateLeadingVideo =
    hasFeaturedVideo &&
    extracted.block &&
    leadingBodyVideoSrc !== null &&
    featuredVideoSrc !== null &&
    leadingBodyVideoSrc === featuredVideoSrc
  const leadingVideoBlock = hasFeaturedVideo ? null : extracted.block
  const bodyContent = hasFeaturedVideo
    ? duplicateLeadingVideo
      ? extracted.remaining
      : post.content
    : extracted.remaining
  const showHeroBodyVideo = Boolean(leadingVideoBlock)
  // `bodyContent` is the source of truth from here on — drop the legacy
  // ternary at the PostContent render site so the dedupe actually applies.
  const articleBodyContent = showHeroBodyVideo || duplicateLeadingVideo ? bodyContent : post.content
  const relatedIds = new Set(relatedPosts.map((relatedPost) => String(relatedPost.id)))
  const hasAdjacentPosts = Boolean(adjacentPosts.previousPost || adjacentPosts.nextPost)
  const moreFromCategoryPosts =
    moreFromCategory?.posts
      .filter((morePost) => !relatedIds.has(String(morePost.id)))
      .slice(0, 4) || []
  const [relatedPostsWithCounters, moreFromCategoryPostsWithCounters, dontMissPostsWithCounters] =
    await Promise.all([
      attachPostCardCounters(relatedPosts),
      attachPostCardCounters(moreFromCategoryPosts),
      attachPostCardCounters(dontMissPosts),
    ])

  const schema = (
    <>
      <PostViewBeacon postId={String(post.id)} />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(blogPostingJsonLd(structuredDataPost, brand)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            breadcrumbJsonLd([
              { name: message('home'), url: absoluteUrl('/') },
              { name: post.title, url: absoluteUrl(postPath(post.slug)) },
            ]),
          ),
        }}
      />
    </>
  )
  const before = (
    <>
      {showTopShare && (
        <ShareButtons
          initialShares={sharesTotal}
          postId={String(post.id)}
          title={post.title}
          url={canonicalUrl}
        />
      )}

      <ExternalLinkCallout link={post.externalUrl} />
    </>
  )
  const photo =
    image && heroImage && !hasFeaturedVideo && !showHeroBodyVideo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={heroImage.src}
        srcSet={heroImage.srcSet}
        alt={mediaAlt(post.featuredImage)}
        width={heroImage.width}
        height={heroImage.height}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        sizes={
          brand.readerTheme
            ? '100vw'
            : '(min-width: 1920px) 940px, (min-width: 1536px) 880px, (min-width: 1280px) 800px, (min-width: 1024px) 760px, calc(100vw - 24px)'
        }
        className="h-auto w-full bg-muted object-contain"
      />
    ) : null
  const hero = hasFeaturedVideo ? (
    <FeaturedVideo video={post.featuredVideo} />
  ) : showHeroBodyVideo && leadingVideoBlock ? (
    <HeroBodyVideo block={leadingVideoBlock} />
  ) : (
    photo
  )
  const { data, headings } = brand.readerTheme
    ? outline(articleBodyContent)
    : { data: articleBodyContent, headings: [] }
  const body = (
    <>
      <GallerySection items={galleryMedia} />

      {post.content && (
        <div
          {...contentLanguageAttributes}
          className={
            brand.readerTheme
              ? 'reader-prose prose-article'
              : 'mt-12 stagger-in stagger-in-delay-2 prose-article'
          }
        >
          {/* When no hero media renders above, the first body image is the
                likely LCP — load it eagerly + high-priority instead of lazy. */}
          <PostContent
            data={data}
            withNewsletter
            eagerFirstImage={!image && !hasFeaturedVideo && !showHeroBodyVideo}
          />
        </div>
      )}

      {downloads.length > 0 && (
        <ArticleDownloads key={post.id} postId={post.id} downloads={downloads} />
      )}
    </>
  )
  const after = (
    <>
      {showBottomShare && (
        <ShareButtons
          initialShares={sharesTotal}
          postId={String(post.id)}
          title={post.title}
          url={canonicalUrl}
        />
      )}

      {postSettings.showVoting && (
        <VoteBox initialScore={votesScoreTotal} postId={String(post.id)} />
      )}

      {postSettings.showReactions && (
        <ReactionBar postId={String(post.id)} counts={counters?.reactionsTotal} />
      )}

      {tags.length > 0 && (
        <footer className="mt-12 flex flex-wrap gap-2 border-t border-border/60 pt-6 font-sans text-sm">
          {tags.map((tag) =>
            tag.slug ? (
              <Link
                key={tag.id || tag.slug}
                href={tagPath(tag.slug)}
                className="text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
              >
                #{tag.name}
              </Link>
            ) : null,
          )}
        </footer>
      )}

      {brand.showAuthor && (
        <div className="cv-auto">
          <AuthorInfo authors={authors} />
        </div>
      )}

      {postSettings.showPreviousNext && hasAdjacentPosts && (
        <nav className="cv-auto mt-10 grid gap-3 border-y border-border/60 py-5 font-sans sm:grid-cols-2">
          {adjacentPosts.previousPost?.slug ? (
            <Link
              href={postPath(adjacentPosts.previousPost.slug)}
              rel="prev"
              className="group block rounded-sm border border-border/70 p-4 transition-colors hover:border-primary"
            >
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                {message('previous')}
              </span>
              <span className="mt-2 block text-base font-semibold leading-tight transition-colors group-hover:text-primary">
                {adjacentPosts.previousPost.title}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {adjacentPosts.nextPost?.slug ? (
            <Link
              href={postPath(adjacentPosts.nextPost.slug)}
              rel="next"
              className="group block rounded-sm border border-border/70 p-4 text-start transition-colors hover:border-primary sm:text-end"
            >
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                {message('next')}
              </span>
              <span className="mt-2 block text-base font-semibold leading-tight transition-colors group-hover:text-primary">
                {adjacentPosts.nextPost.title}
              </span>
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}

      {postSettings.showRelatedPosts && relatedPostsWithCounters.length > 0 && (
        <section
          className="cv-auto mt-12 border-t border-border/60 pt-8"
          aria-labelledby="related-heading"
        >
          <div className="flex items-center gap-3">
            <h2 id="related-heading" className="editorial-section-title">
              {message('relatedArticles')}
            </h2>
            <div className="h-1 flex-1 bg-primary" />
          </div>
          <div className="mt-6 grid gap-7 sm:grid-cols-3">
            {relatedPostsWithCounters.map((relatedPost) => (
              <PostCard key={relatedPost.id} post={relatedPost} />
            ))}
          </div>
        </section>
      )}

      {postSettings.showMoreFromCategory &&
        moreFromCategory &&
        moreFromCategoryPostsWithCounters.length > 0 && (
          <section
            className="cv-auto mt-12 border-t border-border/60 pt-8"
            aria-labelledby="more-category-heading"
          >
            <div className="flex items-center gap-3">
              <h2 id="more-category-heading" className="editorial-section-title">
                {message('moreFrom')} {moreFromCategory.categoryName}
              </h2>
              <div className="h-1 flex-1 bg-primary" />
            </div>
            <div className="mt-6 grid gap-7 sm:grid-cols-2">
              {moreFromCategoryPostsWithCounters.map((categoryPost) => (
                <PostCard key={categoryPost.id} post={categoryPost} />
              ))}
            </div>
          </section>
        )}

      {postSettings.commentsEnabled && (
        <div className="cv-auto">
          <CommentSection comments={comments} postId={String(post.id)} />
        </div>
      )}
    </>
  )

  const picks = postSettings.showDontMiss ? dontMissPostsWithCounters : []
  if (!brand.readerTheme && installationReader) {
    return (
      <installationReader.Article
        {...{ post, authors, categories, commentsTotal, viewsTotal, picks }}
      >
        {schema}
        {before}
        {photo ? (
          <figure className="post-featured-figure">
            {photo}
            {post.imageCredit && (
              <figcaption className="post-featured-caption">{post.imageCredit}</figcaption>
            )}
          </figure>
        ) : (
          hero
        )}
        {body}
        {after}
      </installationReader.Article>
    )
  }

  const { Article } = layouts[brand.readerTheme ?? 'journal']
  const story = toStory({ ...post, counters: { viewsTotal, commentsTotal, sharesTotal } }, brand)
  const meta = (
    <div className="reader-meta">
      {authors.map(
        (a) =>
          a.name && (
            <bdi key={a.id || a.name} {...contentLanguageAttributes}>
              {a.slug ? <Link href={authorPath(a.slug)}>{a.name}</Link> : a.name}
            </bdi>
          ),
      )}
      {story.date && <time dateTime={story.publishedAt}>{story.date}</time>}
      {story.readingTime && <span>{story.readingTime}</span>}
      {story.views && <span>{message('viewCount', story.views)}</span>}
      {postSettings.commentsEnabled && commentsTotal > 0 && (
        <span>{message('commentCount', formatNumber(commentsTotal))}</span>
      )}
    </div>
  )
  const sidebar = picks.length ? (
    <aside className="reader-picks">
      <h2>{message('dontMiss')}</h2>
      {picks.map((pick) => (
        <PostCard key={pick.id} post={pick} variant="list" />
      ))}
    </aside>
  ) : null

  return (
    <>
      {schema}
      <Article
        {...{ story, headings, hero, meta, sidebar }}
        after={<div className="reader-after">{after}</div>}
      >
        {photo && post.imageCredit && (
          <p className="reader-credit" {...contentLanguageAttributes}>
            {post.imageCredit}
          </p>
        )}
        {post.subtitle && (
          <p className="reader-subtitle" {...contentLanguageAttributes}>
            {post.subtitle}
          </p>
        )}
        {before}
        {body}
      </Article>
    </>
  )
}
