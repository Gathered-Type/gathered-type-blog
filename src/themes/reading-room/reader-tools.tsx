'use client'

import { List, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { ThemeToggle } from '@/components/theme-toggle'
import { message } from '@/i18n'
import { contentLanguageAttributes } from '@/i18n/locale'
import type { ArticleProps } from '../types'

type ReaderToolsProps = Pick<ArticleProps, 'headings'> & { title: string }

export function ReaderTools({ headings, title }: ReaderToolsProps) {
  const menu = useRef<HTMLDetailsElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(1)
  const [active, setActive] = useState('')

  useEffect(() => {
    const element = bar.current
    const article = element?.parentElement
    const body = article?.querySelector('.rr-text')
    if (!element || !article || !body) return

    const sections = headings.map(({ id }) => document.getElementById(id))
    let frame = 0
    function refresh() {
      frame = 0
      if (!element || !body) return
      const rect = body.getBoundingClientRect()
      const viewport = window.innerHeight
      const length = Math.max(1, rect.height - viewport * 0.4)
      const progress = Math.min(1, Math.max(0, (viewport * 0.6 - rect.top) / length))
      element.style.setProperty('--progress', String(progress))
      let current = ''
      for (const section of sections) {
        if (!section) continue
        if (section.getBoundingClientRect().top > viewport * 0.32) break
        current = section.id
      }
      setActive(current)
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(refresh)
    }
    function dismiss(event: PointerEvent) {
      const details = menu.current
      if (details?.open && !details.contains(event.target as Node)) details.open = false
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(article)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    document.addEventListener('pointerdown', dismiss)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      document.removeEventListener('pointerdown', dismiss)
    }
  }, [headings])

  function resize(step: number) {
    const next = Math.max(0, Math.min(3, size + step))
    bar.current?.parentElement?.style.setProperty('--rr-scale', String([0.9, 1, 1.12, 1.25][next]))
    setSize(next)
  }

  return (
    <div ref={bar} className="rr-tools">
      <div>
        {headings.length > 0 && (
          <details
            ref={menu}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.currentTarget.open = false
              event.currentTarget.querySelector('summary')?.focus()
            }}
          >
            <summary aria-label={message('articleContents')}>
              <List aria-hidden size={20} />
              <span>{message('articleContents')}</span>
            </summary>
            <nav aria-label={message('articleContents')}>
              {headings.map(({ id, text }) => (
                <a
                  key={id}
                  href={'#' + id}
                  aria-current={active === id ? 'location' : undefined}
                  onClick={() => {
                    if (menu.current) menu.current.open = false
                  }}
                  {...contentLanguageAttributes}
                >
                  {text}
                </a>
              ))}
            </nav>
          </details>
        )}
        <span className="rr-running-title" aria-hidden {...contentLanguageAttributes}>
          {title}
        </span>
        <button
          disabled={size === 0}
          onClick={() => resize(-1)}
          aria-label={message('smallerText')}
          type="button"
        >
          <ZoomOut aria-hidden size={19} />
        </button>
        <button
          disabled={size === 3}
          onClick={() => resize(1)}
          aria-label={message('largerText')}
          type="button"
        >
          <ZoomIn aria-hidden size={21} />
        </button>
        <ThemeToggle />
      </div>
    </div>
  )
}
