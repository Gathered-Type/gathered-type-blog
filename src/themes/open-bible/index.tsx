import { ArrowRight, BookOpen, LayoutGrid } from 'lucide-react'
import Link from 'next/link'

import { message } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import { formatNumber } from '@/lib/utils'
import type { ArticleProps, HomeProps, Story, StoryLink } from '../types'
import { FieldPrint } from './field-print'

function uniqueLinks(links: StoryLink[]) {
  return [...new Map(links.map((link) => [link.href, link])).values()]
}

function PassageIndex({ stories, categories }: { stories: Story[]; categories: StoryLink[] }) {
  const passages = new Map<string, string>()
  for (const story of stories) {
    const reference = story.passage?.trim()
    if (reference && !passages.has(reference)) passages.set(reference, story.href)
    if (passages.size === 4) break
  }
  const hasReferences = passages.size > 0
  if (!hasReferences) {
    for (const item of categories.slice(0, 4)) passages.set(item.label, item.href)
  }
  if (!passages.size) return null
  return (
    <section className="ob-passages">
      <h2>
        {hasReferences ? <BookOpen aria-hidden /> : <LayoutGrid aria-hidden />}
        {hasReferences ? message('browsePassages') : message('categories')}
      </h2>
      <div>
        {Array.from(passages, ([label, href]) => {
          // Only separate the locator when it is an explicit chapter and verse.
          const parts = hasReferences && /^(.+)\s+(\p{N}+[:：]\p{N}+(?:[–-]\p{N}+)?)$/u.exec(label)
          return (
            <Link key={label} href={href}>
              <span {...contentLanguageAttributes}>
                {parts && <span>{parts[1]} </span>}
                <strong>{parts ? parts[2] : label}</strong>
              </span>
              <ArrowRight aria-hidden />
            </Link>
          )
        })}
      </div>
    </section>
  )
}

function Topics({ categories, tags }: { categories: StoryLink[]; tags: StoryLink[] }) {
  if (!categories.length && !tags.length) return null
  return (
    <section className="ob-topics">
      <h2>
        <LayoutGrid aria-hidden />
        {message('topics')}
      </h2>
      <div className="ob-cats">
        {categories.map(({ label, href }) => (
          <Link key={href} href={href}>
            <span {...contentLanguageAttributes}>{label}</span>
            <ArrowRight aria-hidden />
          </Link>
        ))}
      </div>
      {tags.length > 0 && (
        <div className="ob-tags">
          {tags.map(({ label, href }) => (
            <Link key={href} href={href} {...contentLanguageAttributes}>
              {label}
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

function Ranking({ ranked }: Pick<HomeProps, 'ranked'>) {
  if (!ranked.length) return null
  return (
    <section className="ob-ranked">
      <h2>{message('mostViewed')}</h2>
      <ol>
        {ranked.slice(0, 5).map((post, i) => (
          <li key={post.id}>
            <span aria-hidden>{formatNumber(i + 1, { minimumIntegerDigits: 2 })}</span>
            <Link href={post.href} {...contentLanguageAttributes}>
              {post.categories[0] && <small>{post.categories[0].label}</small>}
              {post.title}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Row({ post }: { post: Story }) {
  return (
    <article>
      <Link href={post.href} className="ob-story">
        <div>
          {post.categories[0] && (
            <span className="ob-eyebrow" {...contentLanguageAttributes}>
              {post.categories[0].label}
            </span>
          )}
          <h3 {...contentLanguageAttributes}>{post.title}</h3>
          {post.excerpt && <p {...contentLanguageAttributes}>{post.excerpt}</p>}
          <div className="ob-details">
            {post.date && <time dateTime={post.publishedAt}>{post.date}</time>}
            {post.readingTime && <span>{post.readingTime}</span>}
            {post.views && <span>{message('viewCount', post.views)}</span>}
          </div>
        </div>
        <div className="ob-thumb">
          {post.image ? (
            // Payload already supplies responsive renditions.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              {...post.image}
              sizes="(max-width: 680px) 80px, 178px"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <span className="ob-tile" aria-hidden {...contentLanguageAttributes}>
              <BookOpen aria-hidden />
              {post.passage || post.categories[0]?.label}
            </span>
          )}
        </div>
      </Link>
    </article>
  )
}

export function Home({ lead, posts, ranked, newsletter, eyebrow }: HomeProps) {
  const stories = [lead, ...posts]
  const categories = uniqueLinks(stories.flatMap((post) => post.categories)).slice(0, 6)
  const sidebarCategories = stories.some((story) => story.passage?.trim())
    ? categories
    : categories.slice(4)
  const tags = uniqueLinks(stories.flatMap((post) => post.tags)).slice(0, 4)
  const showSidebar = Boolean(sidebarCategories.length || tags.length || ranked.length)
  return (
    <div className="ob-shell">
      <article className="ob-spread">
        <div>
          <div className="ob-eyebrow">
            <BookOpen aria-hidden />
            {lead.passage || lead.categories[0] ? (
              <span {...contentLanguageAttributes}>{lead.passage || lead.categories[0].label}</span>
            ) : (
              eyebrow || message('featured')
            )}
          </div>
          <h1
            className={lead.title.length > 20 ? 'ob-long' : undefined}
            {...contentLanguageAttributes}
          >
            <Link href={lead.href}>{lead.title}</Link>
          </h1>
          {lead.excerpt && <p {...contentLanguageAttributes}>{lead.excerpt}</p>}
          <Link href={lead.href} className="ob-read">
            {message('readMore')}
            <ArrowRight aria-hidden />
          </Link>
        </div>
        <Link href={lead.href} className="ob-cover" tabIndex={-1} aria-hidden>
          <FieldPrint />
        </Link>
      </article>
      <PassageIndex stories={stories} categories={categories} />
      {posts.length > 0 && (
        <div className={showSidebar ? 'ob-feed ob-with-side' : 'ob-feed'}>
          <section>
            <div className="ob-section">
              <h2>{message('latestArticles')}</h2>
              <Link href="/latest/">
                {message('viewMoreArticles')}
                <ArrowRight aria-hidden />
              </Link>
            </div>
            {posts.map((post) => (
              <Row key={post.id} post={post} />
            ))}
          </section>
          {showSidebar && (
            <aside>
              <Topics categories={sidebarCategories} tags={tags} />
              <Ranking ranked={ranked} />
            </aside>
          )}
        </div>
      )}
      {newsletter}
    </div>
  )
}

export function Article({ story, headings, meta, hero, children, after, sidebar }: ArticleProps) {
  const category = story.categories[0]
  return (
    <article className="ob-shell">
      <header className="ob-spread ob-intro">
        <div>
          {category && (
            <Link className="ob-eyebrow" href={category.href} {...contentLanguageAttributes}>
              {category.label}
            </Link>
          )}
          <h1
            className={story.title.length > 20 ? 'ob-long' : undefined}
            {...contentLanguageAttributes}
          >
            {story.title}
          </h1>
          {story.excerpt && <p {...contentLanguageAttributes}>{story.excerpt}</p>}
          {story.passage && Boolean(hero) && (
            <div className="ob-key">
              <BookOpen aria-hidden />
              {message('keyPassage')}
              <strong {...contentLanguageAttributes}>{story.passage}</strong>
            </div>
          )}
        </div>
        {hero ? (
          <div className="ob-art">{hero}</div>
        ) : (
          story.passage && (
            <div className="ob-bookplate" {...contentLanguageAttributes}>
              <BookOpen aria-hidden size={30} />
              <span className="sr-only">{message('keyPassage')}</span>
              <strong>{story.passage}</strong>
            </div>
          )
        )}
        <div className="ob-meta">{meta}</div>
      </header>
      <div className="ob-reader">
        {headings.length > 0 && (
          <nav className="ob-index" aria-label={message('articleContents')}>
            <details open>
              <summary>{message('articleContents')}</summary>
              <ol>
                {headings.map(({ id, text }) => (
                  <li key={id}>
                    <a href={'#' + id} {...contentLanguageAttributes}>
                      {text}
                    </a>
                  </li>
                ))}
              </ol>
            </details>
          </nav>
        )}
        <div className="ob-content">
          {children}
          {after}
        </div>
        {sidebar && <div className="ob-sidebar">{sidebar}</div>}
      </div>
    </article>
  )
}
