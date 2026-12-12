import type { PostCardPost } from '@/components/post-card'
import { message, siteLocale } from '@/i18n'
import { mediaAlt, mediaSrcSet, relationDocs } from '@/lib/content'
import { categoryPath, postPath, tagPath } from '@/lib/urls'
import { formatDate, formatNumber } from '@/lib/utils'
import type { Story } from './types'

type Node = {
  type?: string
  children?: Node[]
  text?: string
  fields?: { blockType?: string; reference?: string }
}

function root(data: unknown) {
  return (data as { root?: Node } | null)?.root
}

function passage(node?: Node): string | undefined {
  if (node?.fields?.blockType === 'bibleVerse') return node.fields.reference?.trim()
  for (const child of node?.children ?? []) {
    const match = passage(child)
    if (match) return match
  }
}

function headingText(node: Node): string {
  return node.text ?? node.fields?.reference ?? node.children?.map(headingText).join('') ?? ''
}

// Mark the top-level headings before the newsletter divides a Lexical document.
// IDs are ordinal so repeated titles and non-Latin scripts are equally addressable.
export function outline(data: unknown) {
  const source = root(data)
  const headings: { id: string; text: string }[] = []
  if (!source?.children) return { data, headings }
  const children = source.children.map((node) => {
    if (node.type !== 'heading') return node
    const text = headingText(node).trim()
    if (!text) return node
    const id = 'section-' + (headings.length + 1)
    headings.push({ id, text })
    return { ...node, readerId: id }
  })
  return { data: { root: { ...source, children } }, headings }
}

type Source = PostCardPost & {
  authors?: unknown
  tags?: unknown
  content?: unknown
  readingTime?: number | null
}

export function toStory(
  post: Source,
  settings: { showViews: boolean; showImages: boolean; showDuration: boolean },
): Story {
  const image =
    settings.showImages &&
    mediaSrcSet(post.featuredImage, [
      { size: 'card', width: 640 },
      { size: 'heroLg', width: 1280 },
      { size: 'feature', width: 1920 },
    ])
  const links = (items: unknown, path: typeof categoryPath) =>
    relationDocs(items).flatMap((item) =>
      item.name && item.slug ? [{ label: item.name, href: path(item.slug) }] : [],
    )
  const names = relationDocs(post.authors).flatMap((author) => (author.name ? [author.name] : []))
  return {
    id: post.id,
    href: postPath(post.slug ?? ''),
    title: post.title ?? '',
    excerpt: post.excerpt || undefined,
    publishedAt: post.publishedAt || undefined,
    date: formatDate(post.publishedAt) || undefined,
    categories: links(post.categories, categoryPath),
    tags: links(post.tags, tagPath),
    author: names.length ? new Intl.ListFormat(siteLocale.tag).format(names) : undefined,
    image: image ? { ...image, alt: mediaAlt(post.featuredImage) } : undefined,
    views:
      settings.showViews && post.counters?.viewsTotal
        ? formatNumber(post.counters.viewsTotal, { notation: 'compact', maximumFractionDigits: 1 })
        : undefined,
    readingTime:
      settings.showDuration && post.readingTime
        ? message('readDuration', formatNumber(post.readingTime))
        : undefined,
    passage: passage(root(post.content)),
  }
}
