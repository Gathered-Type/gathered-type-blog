import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { message, siteLocale } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import { formatNumber } from '@/lib/utils'

import type { ArticleProps, HomeProps, Story } from '../types'

const month = new Intl.DateTimeFormat(siteLocale.tag, { month: 'short' })

function DateGutter({ story }: { story: Story }) {
  if (!story.date) return null
  const date = story.publishedAt ? new Date(story.publishedAt) : null
  if (!date || !Number.isFinite(date.getTime())) return <span>{story.date}</span>
  return (
    <time className="journal-date" dateTime={story.publishedAt}>
      <span className="sr-only">{story.date}</span>
      <span aria-hidden>{formatNumber(date.getDate())}</span>
      <span aria-hidden>{month.format(date)}</span>
    </time>
  )
}

function Category({ story }: { story: Story }) {
  const category = story.categories[0]
  return category ? (
    <Link href={category.href} prefetch={false} {...contentLanguageAttributes}>
      {category.label}
    </Link>
  ) : null
}

function Photograph({ story, lead = false }: { story: Story; lead?: boolean }) {
  if (!story.image) return null
  return (
    <div className="journal-photo">
      {/* Payload supplies the responsive variants. The linked headline names the story. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...story.image}
        alt=""
        loading={lead ? 'eager' : 'lazy'}
        fetchPriority={lead ? 'high' : 'auto'}
        sizes={
          lead
            ? '(max-width: 899px) 100vw, (max-width: 1440px) 50vw, 700px'
            : '(max-width: 699px) 90vw, 420px'
        }
      />
    </div>
  )
}

function Opening({ siteName, headline, eyebrow, description, lead, newsletter }: HomeProps) {
  const statement = headline || siteName
  const introduction = eyebrow === message('featured') ? siteName : eyebrow
  return (
    <div className="journal-wrap journal-opening">
      <header className="journal-intro">
        {introduction && introduction !== statement && (
          <p className="journal-label" {...contentLanguageAttributes}>
            {introduction}
          </p>
        )}
        <h1 {...contentLanguageAttributes}>{statement}</h1>
        {description && description !== statement && description !== introduction && (
          <p className="journal-summary" {...contentLanguageAttributes}>
            {description}
          </p>
        )}
      </header>
      <article className="journal-lead">
        <p className="journal-label journal-star">{message('featured')}</p>
        <Photograph story={lead} lead />
        <div className="journal-lead-copy">
          <div className="journal-details">
            <Category story={lead} />
            {lead.readingTime && <span>{lead.readingTime}</span>}
          </div>
          <div>
            <h2 {...contentLanguageAttributes}>
              <Link className="journal-story" href={lead.href}>
                {lead.title}
              </Link>
            </h2>
            <p className="journal-details">
              {lead.author && <bdi {...contentLanguageAttributes}>{lead.author}</bdi>}
              {lead.date && <time dateTime={lead.publishedAt}>{lead.date}</time>}
            </p>
          </div>
          <div className="journal-caption">
            {lead.excerpt && <p {...contentLanguageAttributes}>{lead.excerpt}</p>}
            <span className="journal-action" aria-hidden>
              {message('readMore')} <ArrowRight />
            </span>
          </div>
        </div>
      </article>
      {newsletter && <div className="journal-letter">{newsletter}</div>}
    </div>
  )
}

function ReadingList({ posts, ranked = false }: { posts: Story[]; ranked?: boolean }) {
  if (!posts.length) return null
  return (
    <section className={ranked ? 'journal-ranked' : 'journal-latest'}>
      <h2 className="journal-heading">
        <Link href={ranked ? '/popular/' : '/latest/'} prefetch={false}>
          {message(ranked ? 'mostViewed' : 'latestArticles')} <ArrowRight aria-hidden />
        </Link>
      </h2>
      <ol>
        {posts.map((story, index) => (
          <li key={story.id}>
            {ranked ? (
              <span className="journal-rank" aria-hidden>
                {formatNumber(index + 1)}
              </span>
            ) : (
              <DateGutter story={story} />
            )}
            <div>
              <h3 {...contentLanguageAttributes}>
                <Link className="journal-story" href={story.href} prefetch={false}>
                  {story.title}
                </Link>
              </h3>
              <div className="journal-details">
                <Category story={story} />
                {!ranked && story.author && (
                  <bdi {...contentLanguageAttributes}>{story.author}</bdi>
                )}
                {!ranked && story.readingTime && <span>{story.readingTime}</span>}
                {ranked && story.views && <span>{message('viewCount', story.views)}</span>}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function Home(props: HomeProps) {
  const { featured, posts, ranked } = props
  const latest = posts.slice(0, 8)
  const secondary = new Map([...featured, ...posts.slice(8)].map((story) => [story.id, story]))
  latest.forEach((story) => secondary.delete(story.id))
  const picks = Array.from(secondary.values()).slice(0, 3)
  return (
    <div className="journal-home">
      <Opening {...props} />
      {(latest.length > 0 || ranked.length > 0) && (
        <div className="journal-wrap journal-lists">
          <ReadingList posts={latest} />
          <ReadingList posts={ranked.slice(0, 5)} ranked />
        </div>
      )}
      {picks.length > 0 && (
        <section className="journal-wrap journal-picks">
          <h2 className="journal-heading">{message('moreArticles')}</h2>
          <div>
            {picks.map((story) => (
              <article key={story.id}>
                <Photograph story={story} />
                <div className="journal-details">
                  <Category story={story} />
                  {story.date && <time dateTime={story.publishedAt}>{story.date}</time>}
                </div>
                <h3 {...contentLanguageAttributes}>
                  <Link className="journal-story" href={story.href} prefetch={false}>
                    {story.title}
                  </Link>
                </h3>
                {story.excerpt && <p {...contentLanguageAttributes}>{story.excerpt}</p>}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export function Article({ story, meta, headings, hero, children, after, sidebar }: ArticleProps) {
  const contents = headings.length > 1
  return (
    <article className="journal-article">
      <header className="journal-title">
        <div className="journal-title-block">
          <p className="journal-label journal-star">
            <Category story={story} />
          </p>
          <h1
            className={story.title.length > 52 ? 'journal-long' : undefined}
            {...contentLanguageAttributes}
          >
            {story.title}
          </h1>
          {story.excerpt && (
            <p className="journal-summary" {...contentLanguageAttributes}>
              {story.excerpt}
            </p>
          )}
          {meta}
        </div>
        {hero && <div className="journal-hero">{hero}</div>}
      </header>
      <div className="journal-wrap journal-layout">
        {contents && (
          <div className="journal-toc">
            <nav aria-label={message('articleContents')}>
              <h2 className="journal-label">{message('articleContents')}</h2>
              <ol>
                {headings.map(({ id, text }) => (
                  <li key={id}>
                    <a href={'#' + id} {...contentLanguageAttributes}>
                      {text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        )}
        <div className="journal-body">{children}</div>
        {after && <div className="journal-end">{after}</div>}
        {sidebar && <div className="journal-sidebar">{sidebar}</div>}
      </div>
    </article>
  )
}
