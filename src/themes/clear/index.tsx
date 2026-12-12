import { ArrowRight, BookOpen, Eye } from 'lucide-react'
import Link from 'next/link'

import { message } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import { formatNumber } from '@/lib/utils'

import type { ArticleProps, HomeProps, Story } from '../types'

function Kicker({ story }: { story: Story }) {
  const topic = story.categories[0]
  if (!topic) return null
  return (
    <Link
      {...contentLanguageAttributes}
      className="clear-kicker clear-label"
      href={topic.href}
      prefetch={false}
    >
      <BookOpen size={18} aria-hidden />
      <span>{topic.label}</span>
    </Link>
  )
}

function Photo({ story, size }: { story: Story; size: 'lead' | 'card' | 'thumb' }) {
  const lead = size === 'lead'
  if (!story.image) return null
  return (
    <div className="clear-image">
      {/* The CMS serves the width variants, the adjacent headline describes this link. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...story.image}
        alt=""
        loading={lead ? 'eager' : 'lazy'}
        fetchPriority={lead ? 'high' : 'auto'}
        sizes={
          lead
            ? '(max-width: 960px) 92vw, (max-width: 1333px) 57vw, 766px'
            : size === 'card'
              ? '(max-width: 660px) 90vw, (max-width: 960px) 44vw, 378px'
              : '84px'
        }
      />
    </div>
  )
}

function Details({ story, views = false }: { story: Story; views?: boolean }) {
  if (!(story.date || story.readingTime || (views && story.views))) return null
  return (
    <p className="clear-details">
      {story.date && <time dateTime={story.publishedAt}>{story.date}</time>}
      {story.readingTime && <span>{story.readingTime}</span>}
      {views && story.views && (
        <span className="clear-counter">
          <Eye size={16} aria-hidden />
          <span aria-hidden>{story.views}</span>
          <span className="sr-only">{message('viewCount', story.views)}</span>
        </span>
      )}
    </p>
  )
}

function monogram(name: string) {
  const names = name.trim().split(/\s+/)
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  const initial = (word: string) => segmenter.segment(word).containing(0)?.segment || ''
  return initial(names[0]) + (names.length > 1 ? initial(names[names.length - 1]) : '')
}

function Lead({ story }: { story: Story }) {
  return (
    <article className="clear-lead">
      <Kicker story={story} />
      <h1
        className={story.title.length > 75 ? 'clear-long' : undefined}
        {...contentLanguageAttributes}
      >
        <Link href={story.href} className="clear-story">
          {story.title}
        </Link>
      </h1>
      {story.excerpt && (
        <p className="clear-summary" {...contentLanguageAttributes}>
          {story.excerpt}
        </p>
      )}
      <div className="clear-byline">
        {story.author && (
          <span className="clear-initials" aria-hidden {...contentLanguageAttributes}>
            {monogram(story.author)}
          </span>
        )}
        <div>
          {story.author && <bdi {...contentLanguageAttributes}>{story.author}</bdi>}
          <Details story={story} views />
        </div>
        <span className="clear-button" aria-hidden>
          {message('readMore')} <ArrowRight size={18} />
        </span>
      </div>
      <Photo story={story} size="lead" />
    </article>
  )
}

function Latest({ stories }: { stories: Story[] }) {
  return (
    <section className="clear-latest">
      <div className="clear-section-title">
        <h2 className="clear-label">{message('latest')}</h2>
        <Link href="/latest/" prefetch={false}>
          {message('moreArticles')} <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
      <ol>
        {stories.map((story) => (
          <li key={story.id}>
            <div>
              <h3 {...contentLanguageAttributes}>
                <Link href={story.href} prefetch={false} className="clear-story">
                  {story.title}
                </Link>
              </h3>
              <Details story={story} />
            </div>
            <Photo story={story} size="thumb" />
          </li>
        ))}
      </ol>
    </section>
  )
}

function Rankings({ stories }: { stories: Story[] }) {
  return (
    <section className="clear-band clear-ranking">
      <div className="clear-wrap">
        <h2 className="clear-heading">
          <Link href="/popular/" prefetch={false}>
            {message('mostViewed')} <ArrowRight aria-hidden />
          </Link>
        </h2>
        <ol>
          {stories.slice(0, 6).map((story, i) => (
            <li key={story.id}>
              <span aria-hidden>{formatNumber(i + 1)}</span>
              <div>
                <h3 {...contentLanguageAttributes}>
                  <Link href={story.href} prefetch={false} className="clear-story">
                    {story.title}
                  </Link>
                </h3>
                {story.views && (
                  <p className="clear-details">{message('viewCount', story.views)}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function Home({ lead, posts, featured, ranked, newsletter }: HomeProps) {
  const latest = posts.slice(0, 5)
  const topics = new Map(
    [lead, ...posts].flatMap((story) =>
      story.categories.map((category) => [category.href, category.label] as const),
    ),
  )
  const secondary = new Map([...featured, ...posts.slice(5)].map((story) => [story.id, story]))
  latest.forEach((story) => secondary.delete(story.id))
  const more = Array.from(secondary.values()).slice(0, 6)
  return (
    <div className="clear-home">
      <div className="clear-wrap clear-opening">
        <Lead story={lead} />
        {latest.length > 0 && <Latest stories={latest} />}
      </div>
      {(more.length > 0 || topics.size > 0) && (
        <section className="clear-band clear-collection">
          <div className="clear-wrap">
            <h2 className="clear-heading">{message(topics.size ? 'topics' : 'moreArticles')}</h2>
            {topics.size > 0 && (
              <nav aria-label={message('browseCategories')}>
                {Array.from(topics, ([href, name]) => (
                  <Link key={href} href={href} prefetch={false} {...contentLanguageAttributes}>
                    {name}
                  </Link>
                ))}
              </nav>
            )}
            {more.length > 0 && (
              <div className="clear-cards">
                {more.map((story) => (
                  <article key={story.id}>
                    <Photo story={story} size="card" />
                    <Kicker story={story} />
                    <h3 {...contentLanguageAttributes}>
                      <Link className="clear-story" href={story.href} prefetch={false}>
                        {story.title}
                      </Link>
                    </h3>
                    {!story.image && story.excerpt && (
                      <p className="clear-summary" {...contentLanguageAttributes}>
                        {story.excerpt}
                      </p>
                    )}
                    <Details story={story} views />
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
      {ranked.length > 0 && <Rankings stories={ranked} />}
      {newsletter && <div className="clear-wrap clear-letter">{newsletter}</div>}
    </div>
  )
}

export function Article({ story, meta, hero, children, after, sidebar }: ArticleProps) {
  return (
    <article className="clear-article">
      <header className="clear-wrap clear-title">
        <Kicker story={story} />
        <h1
          className={story.title.length > 75 ? 'clear-long' : undefined}
          {...contentLanguageAttributes}
        >
          {story.title}
        </h1>
        {story.excerpt && (
          <p className="clear-summary" {...contentLanguageAttributes}>
            {story.excerpt}
          </p>
        )}
        {meta}
      </header>
      {hero && <div className="clear-wrap clear-hero">{hero}</div>}
      <div className="clear-wrap clear-layout">
        <div className="clear-body">{children}</div>
        {after && <div className="clear-end">{after}</div>}
        {sidebar && <div className="clear-sidebar">{sidebar}</div>}
      </div>
    </article>
  )
}
