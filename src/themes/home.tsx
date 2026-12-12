import { getPayload, type Where } from 'payload'
import config from '@payload-config'
import Link from 'next/link'
import { message } from '@/i18n'
import { sitePack } from '@/site-pack'
import type { getSiteIdentity } from '@/lib/get-site-identity'
import { postCardSelect } from '@/lib/archive-posts'
import { attachPostCardCounters } from '@/lib/post-card-counters'
import { GhostNewsletter } from '@/components/ghost-newsletter'
import { layouts } from './index'
import { toStory } from './story'

export async function ReaderHome({
  brand,
}: {
  brand: Awaited<ReturnType<typeof getSiteIdentity>>
}) {
  if (!brand.readerTheme) return null
  const { Home } = layouts[brand.readerTheme]
  const payload = await getPayload({ config })
  const settings = await payload.findGlobal({ slug: 'homepageSettings', depth: 0 })
  const ids = (settings.featuredPosts ?? []).map((item) =>
    typeof item === 'object' ? item.id : item,
  )
  const published: Where = {
    _status: { equals: 'published' },
    publishedAt: { less_than_equal: new Date().toISOString() },
  }
  const select = {
    ...postCardSelect,
    authors: true,
    tags: true,
    readingTime: true,
    ...(brand.readerTheme === 'open-bible' ? { content: true as const } : {}),
  } as const
  const find = (where: Where, limit: number) =>
    payload.find({
      collection: 'posts',
      where,
      select,
      limit,
      sort: '-publishedAt',
      depth: 1,
      populate: { users: { name: true } },
    })
  // Fetch the selected and ranked posts in one batch, with the same publication
  // filter as the feed. Counters can outlive a post's public status.
  const [latest, popular] = await Promise.all([
    find(published, Math.min(24, Math.max(3, settings.postsPerPage ?? 12))),
    brand.showRankings
      ? payload.find({
          collection: 'post-counters',
          where: { viewsTotal: { greater_than: 0 } },
          sort: '-viewsTotal',
          limit: 5,
          depth: 0,
          select: { post: true },
        })
      : null,
  ])
  const rankedIds = (popular?.docs ?? []).map(({ post }) =>
    typeof post === 'object' ? post.id : post,
  )
  const latestIds = new Set(latest.docs.map((p) => p.id))
  const extra = [...new Set([...ids, ...rankedIds])].filter((id) => !latestIds.has(id))
  const selected = extra.length
    ? await find({ ...published, id: { in: extra } }, extra.length)
    : null
  const all = [...latest.docs, ...(selected?.docs ?? [])].filter((p) => p.slug)
  const stories = (brand.showViews ? await attachPostCardCounters(all) : all).map((p) =>
    toStory(p, brand),
  )
  const ordered = (keys: number[]) => keys.flatMap((id) => stories.filter((p) => p.id === id))
  const posts = stories.filter(
    (story) => latestIds.has(Number(story.id)) || ids.includes(Number(story.id)),
  )
  const picked = ordered(ids)
  const [lead, ...featured] = picked.length ? picked : posts.slice(0, 6)
  if (!lead)
    return (
      <section className="editorial-shell py-20">
        <h1>{brand.mastheadName}</h1>
        <p>
          {message('noArticles')}{' '}
          <Link href="/admin" className="underline">
            {message('openAdmin')}
          </Link>{' '}
          {message('createFirstArticle')}
        </p>
      </section>
    )

  const heading = settings.headline?.trim()
  const eyebrow = settings.eyebrow?.trim()
  return (
    <>
      <Home
        siteName={brand.mastheadName}
        headline={
          heading && heading !== (sitePack.tagline || sitePack.name) ? heading : brand.description
        }
        description={settings.description?.trim() || ''}
        eyebrow={
          eyebrow && eyebrow.toLowerCase() !== 'latest stories' ? eyebrow : message('featured')
        }
        lead={lead}
        featured={featured}
        posts={posts
          .filter((p) => p.id !== lead.id)
          .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''))}
        ranked={ordered(rankedIds)}
        newsletter={
          brand.showNewsletter ? (
            <div className="reader-newsletter">
              <GhostNewsletter variant="inline" siteName={brand.localName} />
            </div>
          ) : null
        }
      />
      {['desk', 'notebook'].includes(brand.readerTheme) && (
        <div className="reader-more">
          <Link href="/latest/">{message('viewMoreArticles')}</Link>
        </div>
      )}
    </>
  )
}
