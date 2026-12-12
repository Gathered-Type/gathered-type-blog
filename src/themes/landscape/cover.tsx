'use client'

import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { message } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import { formatNumber } from '@/lib/utils'
import type { Story } from '../types'

function Hills() {
  return (
    <svg
      className="land-back"
      aria-hidden="true"
      viewBox="0 0 1440 800"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="land-sky" x2="0%" y2="100%">
          <stop stopColor="#668994" />
          <stop offset=".58" stopColor="#edc9a0" />
          <stop offset="1" stopColor="#d57758" />
        </linearGradient>
      </defs>
      <rect width="1440" height="800" fill="url(#land-sky)" />
      <circle cx="1020" cy="345" r="107" fill="#fff2ca" />
      <path
        fill="#b7947e"
        d="M0 420L406 375 650 406 751 388 871 419 942 398 977 404 1110 376 1150 382 1316 303 1440 286V800H0Z"
      />
      <path
        fill="#708182"
        d="M0 350L400 415 520 361 700 465 770 454 900 494 1034 420 1104 426 1200 389 1243 392 1356 339 1440 308V800H0Z"
      />
      <path
        fill="#446365"
        d="M0 290L203 316 408 438 554 482 750 544 881 540 960 509 1140 463 1192 469 1330 411 1440 403V800H0Z"
      />
      <path
        fill="#213f45"
        d="M0 316L180 366 317 418 462 492 533 498 670 572 804 596 971 624 1191 572 1294 576 1440 516V800H0Z"
      />
      <path fill="#102932" d="M0 534L430 692 841 741 1188 629 1248 623 1440 548V800H0Z" />
    </svg>
  )
}

const number = (n: number) => formatNumber(n, { minimumIntegerDigits: 2 })
export function Cover({ stories }: { stories: Story[] }) {
  const [position, setPosition] = useState(0)
  const index = position % stories.length
  const story = stories[index]
  return (
    <section className="land-cover" aria-label={message('featured')}>
      {story.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={story.id}
          className="land-back"
          {...story.image}
          sizes="100vw"
          alt=""
          fetchPriority="high"
        />
      ) : (
        <Hills />
      )}
      <div className="land-wrap land-front">
        <div className="land-copy" aria-live="polite" aria-atomic="true">
          <div className="land-kicker">
            {message('featured')}
            {story.categories[0] && (
              <bdi {...contentLanguageAttributes}>{story.categories[0].label}</bdi>
            )}
          </div>
          <h1 {...contentLanguageAttributes}>
            <Link href={story.href}>{story.title}</Link>
          </h1>
          {story.excerpt && <p {...contentLanguageAttributes}>{story.excerpt}</p>}
          <div className="reader-meta">
            {story.author && <bdi {...contentLanguageAttributes}>{story.author}</bdi>}
            {story.date && <time dateTime={story.publishedAt}>{story.date}</time>}
            {story.readingTime && <span>{story.readingTime}</span>}
          </div>
          <Link className="land-link" href={story.href}>
            {message('readMore')} <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
        {stories.length > 1 && (
          <div className="land-controls">
            <bdi>
              {number(index + 1)} / {number(stories.length)}
            </bdi>
            <button
              type="button"
              aria-label={message('previous')}
              onClick={() => setPosition((index + stories.length - 1) % stories.length)}
            >
              <ArrowLeft aria-hidden />
            </button>
            <button
              type="button"
              aria-label={message('next')}
              onClick={() => setPosition((index + 1) % stories.length)}
            >
              <ArrowRight aria-hidden />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
