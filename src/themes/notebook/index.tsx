import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { message, siteLocale } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import { formatNumber } from '@/lib/utils'
import type { ArticleProps, HomeProps, Story } from '../types'
import { Sprig } from './sprig'

const monthFormat = new Intl.DateTimeFormat(siteLocale.tag, {
  year: 'numeric',
  month: 'long',
  numberingSystem: siteLocale.language === 'km' ? 'khmr' : undefined,
})

const dateFormat = new Intl.DateTimeFormat(siteLocale.tag, {
  month: 'short',
  day: 'numeric',
  numberingSystem: siteLocale.language === 'km' ? 'khmr' : undefined,
})

function dateOf(story?: Story) {
  if (!story?.publishedAt) return null
  const date = new Date(story.publishedAt)
  return Number.isNaN(date.getTime()) ? null : date
}

function Category({ story }: { story: Story }) {
  const category = story.categories[0]
  if (!category) return null
  return (
    <Link className="notebook-category" href={category.href} {...contentLanguageAttributes}>
      {category.label}
    </Link>
  )
}

function Entry({ story, shortDate }: { story: Story; shortDate?: string }) {
  return (
    <article className="notebook-entry">
      {(shortDate || story.date) && (
        <time dateTime={story.publishedAt}>{shortDate || story.date}</time>
      )}
      <div className="notebook-summary" {...contentLanguageAttributes}>
        <h3>
          <Link href={story.href}>{story.title}</Link>
        </h3>
        {story.excerpt && <p>{story.excerpt}</p>}
      </div>
      {story.image && (
        // The available width variants come from the CMS media collection.
        // eslint-disable-next-line @next/next/no-img-element
        <img {...story.image} sizes="(max-width: 1020px) 60px, 90px" loading="lazy" />
      )}
    </article>
  )
}

function Archive({ entries, previous }: { entries: Story[]; previous?: Story }) {
  const before = dateOf(previous)
  let lastMonth = before ? monthFormat.format(before) : null
  return entries.map((story) => {
    const date = dateOf(story)
    const month = date && monthFormat.format(date)
    const showMonth = month && month !== lastMonth
    lastMonth = month
    return (
      <div key={story.id} className="notebook-item">
        {showMonth && <p className="notebook-month">{month}</p>}
        <Entry story={story} shortDate={date ? dateFormat.format(date) : undefined} />
      </div>
    )
  })
}

export function Home({
  lead,
  posts: archive,
  ranked,
  headline,
  description,
  siteName,
  newsletter,
}: HomeProps) {
  const categories = new Map(
    [lead, ...archive].flatMap((story) =>
      story.categories.map((category) => [category.href, category.label] as const),
    ),
  )

  return (
    <div className="notebook-home">
      <article className="notebook-lead">
        <div className="notebook-eyebrow">
          {lead.date && <time dateTime={lead.publishedAt}>{lead.date}</time>}
          <Category story={lead} />
        </div>
        <h1 {...contentLanguageAttributes}>
          <Link href={lead.href}>{lead.title}</Link>
        </h1>
        {lead.excerpt && (
          <p className="notebook-excerpt" {...contentLanguageAttributes}>
            {lead.excerpt}
          </p>
        )}
        <Link className="notebook-continue" href={lead.href}>
          {message('readMore')} <ArrowRight size={18} aria-hidden />
        </Link>
      </article>

      {archive.length > 0 && (
        <section className="notebook-latest">
          <h2>{message('latestArticles')}</h2>
          <Archive entries={archive.slice(0, 2)} />
        </section>
      )}

      <aside className="notebook-about">
        <Sprig />
        <h2 {...contentLanguageAttributes}>{description ? headline || siteName : siteName}</h2>
        {(description || (headline && headline !== siteName)) && (
          <p {...contentLanguageAttributes}>{description || headline}</p>
        )}
        {newsletter}
      </aside>

      {archive.length > 2 && (
        <section className="notebook-archive" aria-label={message('moreArticles')}>
          <Archive entries={archive.slice(2)} previous={archive[1]} />
        </section>
      )}

      {ranked.length > 0 && (
        <aside className="notebook-ranked">
          <h2>{message('popularArticles')}</h2>
          <ol>
            {ranked.slice(0, 3).map((story, index) => (
              <li key={story.id}>
                <span aria-hidden>{formatNumber(index + 1)}</span>
                <Link href={story.href} {...contentLanguageAttributes}>
                  {story.title}
                </Link>
              </li>
            ))}
          </ol>
        </aside>
      )}

      {categories.size > 1 && (
        <nav className="notebook-picks" aria-label={message('browseCategories')}>
          <h2>{message('categories')}</h2>
          {[...categories].map(([href, label]) => (
            <Link key={href} href={href} {...contentLanguageAttributes}>
              {label} <ArrowRight aria-hidden size={18} />
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}

export function Article({ story, meta, hero, children, after, sidebar }: ArticleProps) {
  return (
    <article className="notebook-article">
      <header className="notebook-title">
        <Category story={story} />
        <h1 {...contentLanguageAttributes}>{story.title}</h1>
        {story.excerpt && (
          <p className="notebook-excerpt" {...contentLanguageAttributes}>
            {story.excerpt}
          </p>
        )}
        {meta}
      </header>
      {hero}
      {children}
      <div className="notebook-end">
        <Sprig />
      </div>
      {after}
      {sidebar}
    </article>
  )
}
