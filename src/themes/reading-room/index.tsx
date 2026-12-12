import { ArrowRight, Eye, Flame } from 'lucide-react'
import Link from 'next/link'

import { message } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import { formatNumber } from '@/lib/utils'
import type { ArticleProps, HomeProps, Story } from '../types'
import { ReaderTools } from './reader-tools'

function Details({ story, date = false }: { story: Story; date?: boolean }) {
  const category = story.categories[0]
  return (
    <div className="rr-info">
      {date
        ? story.date && <time dateTime={story.publishedAt}>{story.date}</time>
        : category && (
            <span className="rr-category" {...contentLanguageAttributes}>
              {category.label}
            </span>
          )}
      {story.readingTime && <span>{story.readingTime}</span>}
      {story.views && (
        <span className="rr-views">
          <Eye aria-hidden size={15} />
          <span className="sr-only">{message('views')}</span>
          {story.views}
        </span>
      )}
    </div>
  )
}

function Lead({ story, eyebrow }: { story: Story; eyebrow: string }) {
  const category = story.categories[0]
  return (
    <article className="rr-band rr-feature">
      <div className="rr-wrap rr-front">
        <div>
          <div className="rr-kicker">
            <span>{eyebrow || message('featured')}</span>
            {category && (
              <Link href={category.href} {...contentLanguageAttributes}>
                {category.label}
              </Link>
            )}
          </div>
          <h1
            className={story.title.length > 20 ? 'rr-long' : undefined}
            {...contentLanguageAttributes}
          >
            <Link href={story.href}>{story.title}</Link>
          </h1>
          {story.excerpt && <p {...contentLanguageAttributes}>{story.excerpt}</p>}
          {story.author && <strong {...contentLanguageAttributes}>{story.author}</strong>}
          <Details story={story} date />
          <Link className="rr-cta" href={story.href}>
            {message('readMore')}
            <ArrowRight aria-hidden size={19} />
          </Link>
        </div>
        {story.image && (
          <Link href={story.href} className="rr-arch" aria-hidden tabIndex={-1}>
            {/* Use the media service's responsive image ladder. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              {...story.image}
              sizes="(max-width: 760px) 90vw, (max-width: 1250px) 44vw, 536px"
              fetchPriority="high"
            />
          </Link>
        )}
      </div>
    </article>
  )
}

function FeedItem({ story }: { story: Story }) {
  return (
    <article>
      <Link className="rr-row" href={story.href}>
        {story.date && <time dateTime={story.publishedAt}>{story.date}</time>}
        <div>
          <h3 {...contentLanguageAttributes}>{story.title}</h3>
          {story.excerpt && <p {...contentLanguageAttributes}>{story.excerpt}</p>}
          <Details story={story} />
        </div>
        {story.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            {...story.image}
            sizes="(max-width: 760px) 92px, 132px"
            loading="lazy"
            decoding="async"
          />
        )}
      </Link>
    </article>
  )
}

function Ranked({ ranked }: Pick<HomeProps, 'ranked'>) {
  return (
    <section>
      <h2>{message('mostViewed')}</h2>
      <ol className="rr-ranked">
        {ranked.slice(0, 5).map((story, i) => (
          <li key={story.id}>
            <Link href={story.href}>
              <span aria-hidden>{formatNumber(i + 1)}</span>
              <div>
                <h3 {...contentLanguageAttributes}>{story.title}</h3>
                <Details story={story} />
              </div>
            </Link>
          </li>
        ))}
      </ol>
      <Link className="rr-cta" href="/popular/">
        {message('popularArticles')}
        <ArrowRight aria-hidden size={16} />
      </Link>
    </section>
  )
}

export function Home({ lead, posts, ranked, newsletter, eyebrow }: HomeProps) {
  const links = [lead, ...posts].flatMap((story) => [...story.categories, ...story.tags])
  const topics = Array.from(new Map(links.map((link) => [link.href, link])).values()).slice(0, 12)
  return (
    <div className="rr-home">
      <Lead story={lead} eyebrow={eyebrow} />
      {posts.length > 0 && (
        <div className="rr-wrap rr-grid">
          <section>
            <div className="rr-section">
              <h2>{message('latest')}</h2>
              <Link className="rr-cta" href="/latest/">
                {message('viewMoreArticles')}
                <ArrowRight aria-hidden size={16} />
              </Link>
            </div>
            {posts.map((story) => (
              <FeedItem key={story.id} story={story} />
            ))}
          </section>
          {(ranked.length > 0 || topics.length > 0) && (
            <aside>
              {ranked.length > 0 && <Ranked ranked={ranked} />}
              {topics.length > 0 && (
                <section>
                  <h2>{message('topics')}</h2>
                  <div className="rr-topics">
                    {topics.map(({ href, label }) => (
                      <Link key={href} href={href} {...contentLanguageAttributes}>
                        {label}
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </aside>
          )}
        </div>
      )}
      {newsletter}
    </div>
  )
}

export function Article({ story, hero, meta, headings, children, after, sidebar }: ArticleProps) {
  const category = story.categories[0]
  return (
    <article className="rr-article">
      <header className="rr-band rr-title">
        {category && (
          <Link className="rr-kicker" href={category.href} {...contentLanguageAttributes}>
            {category.label}
          </Link>
        )}
        <h1
          className={story.title.length > 20 ? 'rr-long' : undefined}
          {...contentLanguageAttributes}
        >
          {story.title}
        </h1>
        {story.excerpt && <p {...contentLanguageAttributes}>{story.excerpt}</p>}
        {meta}
      </header>
      <div className="rr-reading">
        <ReaderTools headings={headings} title={story.title} key={story.id} />
        {hero && <div className="rr-art">{hero}</div>}
        <div className="rr-text">{children}</div>
        <div className="rr-end" aria-hidden>
          <Flame size={17} />
        </div>
      </div>
      <div className="rr-wrap rr-tail">
        {after}
        {sidebar}
      </div>
    </article>
  )
}
