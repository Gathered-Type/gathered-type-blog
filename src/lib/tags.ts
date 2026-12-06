import config from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

/* Small tag archives stay reachable. Exclude them from the sitemap and
 * search indexes to keep the focus on the published articles. */
export const TAG_MIN_INDEXABLE_POSTS = 3

// Count the published, already-live posts carrying a tag. Mirrors the
// published/future-date gating used everywhere else so the threshold matches
// what a visitor actually sees on the archive.
export const countTagPublishedPosts = cache(async function countTagPublishedPosts(
  tagId: number | string,
): Promise<number> {
  const payload = await getPayload({ config })
  const { totalDocs } = await payload.count({
    collection: 'posts',
    where: {
      and: [
        { tags: { contains: tagId } },
        { _status: { equals: 'published' } },
        { publishedAt: { less_than_equal: new Date().toISOString() } },
      ],
    },
  })

  return totalDocs
})
