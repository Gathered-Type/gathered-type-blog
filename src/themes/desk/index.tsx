import { ArrowRight, Clock3, Eye, TrendingUp } from 'lucide-react'
import Link from 'next/link'

import { message } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import { formatNumber } from '@/lib/utils'
import type { ArticleProps, HomeProps, Story } from '../types'

function Category({ story }: { story: Story }) {
  const category = story.categories[0]
  if (!category) return null
  return (
    <Link className="desk-label" href={category.href} {...contentLanguageAttributes}>
      {category.label}
    </Link>
  )
}

function Lead({ story, eyebrow }: { story: Story; eyebrow: string }) {
  return (
    <article className="desk-lead">
      <div className="desk-cover">
        {story.image && (
          // Payload supplies a responsive image ladder directly from the media host.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            {...story.image}
            sizes="(max-width: 740px) 90vw, (max-width: 950px) 60vw, 48vw"
            fetchPriority="high"
          />
        )}
        <span {...contentLanguageAttributes}>{eyebrow || message('featured')}</span>
      </div>
      <div className="desk-kicker">
        <Category story={story} />
        {story.readingTime && (
          <span>
            <Clock3 size={15} aria-hidden />
            {story.readingTime}
          </span>
        )}
      </div>
      <h1 {...contentLanguageAttributes}>
        <Link href={story.href}>{story.title}</Link>
      </h1>
      {story.excerpt && (
        <p className="desk-dek" {...contentLanguageAttributes}>
          {story.excerpt}
        </p>
      )}
      <Link className="desk-read" href={story.href}>
        {message('readMore')} <ArrowRight aria-hidden size={17} />
      </Link>
    </article>
  )
}

function StoryRow({ story, support = false }: { story: Story; support?: boolean }) {
  const Heading = support ? 'h2' : 'h3'
  return (
    <article className="desk-row">
      {story.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          {...story.image}
          sizes={support ? '(max-width: 740px) 94px, 25vw' : '108px'}
          loading={support ? 'eager' : 'lazy'}
        />
      )}
      <div>
        {story.categories[0] && (
          <span className="desk-label" {...contentLanguageAttributes}>
            {story.categories[0].label}
          </span>
        )}
        <Heading {...contentLanguageAttributes}>
          <Link href={story.href}>{story.title}</Link>
        </Heading>
        {(story.author || story.date) && (
          <div className="desk-info">
            {story.author && <bdi {...contentLanguageAttributes}>{story.author}</bdi>}
            {story.date && <time dateTime={story.publishedAt}>{story.date}</time>}
          </div>
        )}
      </div>
    </article>
  )
}

function Rankings({ stories }: { stories: Story[] }) {
  return (
    <aside className="desk-rank">
      <h2>
        {message('popularArticles')} <TrendingUp size={22} aria-hidden />
      </h2>
      <ol>
        {stories.slice(0, 5).map((story, i) => (
          <li key={story.id}>
            <span className="desk-rank-number" aria-hidden>
              {formatNumber(i + 1, { minimumIntegerDigits: 2 })}
            </span>
            <div>
              <h3 {...contentLanguageAttributes}>
                <Link href={story.href}>{story.title}</Link>
              </h3>
              {story.views && (
                <span className="desk-info">
                  <Eye aria-hidden size={15} />
                  <span className="sr-only">{message('views')}</span>
                  {story.views}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </aside>
  )
}

export function Home({ lead, posts, featured, ranked, newsletter, eyebrow }: HomeProps) {
  const support = featured.slice(0, 2)
  for (const post of posts) {
    if (support.length === 2) break
    if (!support.some(({ id }) => id === post.id)) support.push(post)
  }
  const categories = new Map(
    [lead, ...posts].flatMap((story) =>
      story.categories.map((category) => [category.href, category.label] as const),
    ),
  )
  const remaining = posts.filter((post) => !support.some(({ id }) => id === post.id))
  // Keep a substantial latest section on publications with short archives.
  const briefs = remaining.length >= 6 ? remaining.splice(0, 3) : []

  return (
    <div className="desk-home">
      <div className="desk-front">
        <div className="desk-stories">
          <Lead story={lead} eyebrow={eyebrow} />
          {support.length > 0 && (
            <div className="desk-support">
              {support.map((story) => (
                <StoryRow key={story.id} story={story} support />
              ))}
            </div>
          )}
        </div>
        {ranked.length > 0 && <Rankings stories={ranked} />}
      </div>
      {briefs.length > 0 && (
        <section className="desk-briefs">
          <h2>{message('moreArticles')}</h2>
          {briefs.map((story) => (
            <Link key={story.id} href={story.href} {...contentLanguageAttributes}>
              {story.title} <ArrowRight size={17} aria-hidden />
            </Link>
          ))}
        </section>
      )}
      {remaining.length > 0 && (
        <section className="desk-latest">
          <h2>{message('latestArticles')}</h2>
          <div className="desk-grid">
            {remaining.map((story) => (
              <StoryRow key={story.id} story={story} />
            ))}
          </div>
        </section>
      )}
      {newsletter}
      {categories.size > 1 && (
        <nav className="desk-topics" aria-label={message('browseCategories')}>
          <h2>{message('categories')}</h2>
          {[...categories].map(([href, label]) => (
            <Link key={href} href={href} {...contentLanguageAttributes}>
              {label} <ArrowRight size={17} aria-hidden />
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}

export function Article({ story, headings, meta, hero, children, after, sidebar }: ArticleProps) {
  const outline = headings.length > 1
  return (
    <article className="desk-article">
      <header className="desk-title">
        <Category story={story} />
        <h1 {...contentLanguageAttributes}>{story.title}</h1>
        {story.excerpt && (
          <p className="desk-dek" {...contentLanguageAttributes}>
            {story.excerpt}
          </p>
        )}
        {meta}
      </header>
      <div className="desk-columns">
        <div className="desk-reading">
          {hero}
          {children}
          {after}
        </div>
        {(outline || sidebar) && (
          <div className="desk-rail">
            {outline && (
              <nav className="desk-outline" aria-label={message('articleContents')}>
                <h2>{message('articleContents')}</h2>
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
            )}
            {sidebar}
          </div>
        )}
      </div>
    </article>
  )
}
