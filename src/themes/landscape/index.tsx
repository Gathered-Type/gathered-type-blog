import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { message } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import { formatNumber } from '@/lib/utils'
import { Cover } from './cover'
import type { ArticleProps, HomeProps } from '../types'

export function Home({ lead, featured, posts, ranked, newsletter }: HomeProps) {
  const topics = new Map(
    [lead, ...posts].flatMap((story) =>
      story.categories.map(({ href, label }) => [href, label] as const),
    ),
  )
  return (
    <div className="land-home">
      <Cover key={lead.id} stories={[lead, ...featured.slice(0, 2)]} />
      {posts.length > 0 && (
        <section className="land-wrap land-feed">
          <header>
            <h2>{message('latestArticles')}</h2>
            <Link href="/latest/">
              {message('viewMoreArticles')} <ArrowRight aria-hidden size={18} />
            </Link>
          </header>
          <div className="land-grid">
            {posts.map((post) => (
              <article key={post.id}>
                <Link href={post.href}>
                  {post.image && (
                    <div className="land-photo">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        {...post.image}
                        loading="lazy"
                        alt=""
                        sizes="(max-width: 650px) 95vw, (max-width: 1000px) 45vw, 33vw"
                      />
                    </div>
                  )}
                  <div className="reader-meta">
                    {post.categories[0] && (
                      <bdi {...contentLanguageAttributes}>{post.categories[0].label}</bdi>
                    )}
                    {post.date && <time dateTime={post.publishedAt}>{post.date}</time>}
                    {post.readingTime && <span>{post.readingTime}</span>}
                  </div>
                  <h3 {...contentLanguageAttributes}>{post.title}</h3>
                  {post.excerpt && <p {...contentLanguageAttributes}>{post.excerpt}</p>}
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
      {ranked.length > 0 && (
        <section className="land-band">
          <div className="land-wrap">
            <h2>{message('mostViewed')}</h2>
            <ol>
              {ranked.map((post, index) => (
                <li key={post.id}>
                  <span aria-hidden>{formatNumber(index + 1, { minimumIntegerDigits: 2 })}</span>
                  <Link href={post.href} {...contentLanguageAttributes}>
                    {post.title}
                  </Link>
                  {post.views && <small>{message('viewCount', post.views)}</small>}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
      {topics.size > 0 && (
        <nav className="land-wrap land-topics" aria-label={message('browseCategories')}>
          {[...topics].map(([href, label]) => (
            <Link key={href} href={href} {...contentLanguageAttributes}>
              {label}
            </Link>
          ))}
        </nav>
      )}
      {newsletter && <div className="land-wrap">{newsletter}</div>}
    </div>
  )
}

export function Article({ story, hero, meta, children, after, sidebar }: ArticleProps) {
  const category = story.categories[0]
  return (
    <article className="land-article">
      <header className="land-title">
        <div className="land-wrap">
          <div>
            {category && (
              <Link className="land-kicker" href={category.href} {...contentLanguageAttributes}>
                {category.label}
              </Link>
            )}
            <h1 {...contentLanguageAttributes}>{story.title}</h1>
            {story.excerpt && <p {...contentLanguageAttributes}>{story.excerpt}</p>}
            {meta}
          </div>
          {hero && <div className="land-hero">{hero}</div>}
        </div>
      </header>
      <div className="land-body">
        {children}
        {after}
        {sidebar}
      </div>
    </article>
  )
}
