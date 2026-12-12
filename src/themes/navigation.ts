import { sitePack } from '@/site-pack'
import type { Payload } from 'payload'
import type { MainNavigation } from '@/payload-types'
import { categoryPath, pagePath, postPath, tagPath } from '@/lib/urls'

export type NavLink = {
  children?: NavLink[]
  href: string
  icon?: 'hot' | 'latest' | 'popular' | 'search' | 'trending'
  label: string
  newTab?: boolean
}

type NavItem = NonNullable<MainNavigation['primaryItems']>[number]

function navHref(item: NavItem) {
  switch (item.linkType) {
    case 'page':
      return typeof item.page === 'object' && item.page?.slug ? pagePath(item.page.slug) : ''
    case 'category':
      return typeof item.category === 'object' && item.category?.slug
        ? categoryPath(item.category.slug)
        : ''
    case 'tag':
      return typeof item.tag === 'object' && item.tag?.slug ? tagPath(item.tag.slug) : ''
    case 'post':
      return typeof item.post === 'object' && item.post?.slug ? postPath(item.post.slug) : ''
    default:
      return item.url || ''
  }
}

function normalizeLinks(items: NavItem[] | null | undefined): NavLink[] {
  if (!Array.isArray(items)) return []

  return items
    .map((item) => ({
      href: navHref(item),
      label: item.label || '',
      newTab: item.openInNewTab === true,
    }))
    .filter((item) => item.href && item.label)
}

function hasConfiguredPrimaryLinks(links: NavLink[]) {
  return links.some((link) => link.href !== '/' && link.href !== '')
}

async function findPrimaryCategoryLinks(payload: Payload) {
  const select = {
    name: true,
    slug: true,
  } as const

  const featuredCategories = await payload.find({
    collection: 'categories',
    where: {
      showInPrimaryNav: {
        equals: true,
      },
    },
    sort: 'navOrder',
    limit: 8,
    depth: 0,
    select,
  })

  const categories =
    featuredCategories.docs.length > 0
      ? featuredCategories
      : await payload.find({
          collection: 'categories',
          sort: 'navOrder',
          limit: 8,
          depth: 0,
          select,
        })

  return categories.docs
    .filter((category) => category.slug)
    .map((category) => ({
      href: categoryPath(category.slug),
      label: category.name || '',
    }))
    .filter((item) => item.label)
}

export async function navigation(payload: Payload) {
  const nav: MainNavigation | null = await payload
    .findGlobal({ slug: 'mainNavigation', depth: 1 })
    .catch(() => null)
  const primaryLinks = normalizeLinks(nav?.primaryItems)
  return {
    primaryLinks: hasConfiguredPrimaryLinks(primaryLinks)
      ? primaryLinks
      : (sitePack.primaryLinks ?? (await findPrimaryCategoryLinks(payload))),
    utilityLinks: normalizeLinks(nav?.utilityItems),
  }
}
