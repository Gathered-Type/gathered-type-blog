import type { ReactNode } from 'react'

export type StoryLink = { href: string; label: string }
export type Story = {
  id: string | number
  title: string
  href: string
  excerpt?: string
  publishedAt?: string
  date?: string
  author?: string
  categories: StoryLink[]
  tags: StoryLink[]
  image?: { src: string; alt: string; width: number; height: number; srcSet?: string }
  views?: string
  readingTime?: string
  passage?: string
}

export type HomeProps = {
  siteName: string
  headline: string
  description: string
  eyebrow: string
  lead: Story
  featured: Story[] // additional selections, also present in posts
  posts: Story[] // all non-lead stories, newest first
  ranked: Story[] // empty if disabled
  newsletter: ReactNode
}

export type ArticleProps = {
  story: Story
  headings: { id: string; text: string }[]
  meta: ReactNode // linked authors, date, reading time, views and comment count
  hero: ReactNode // responsive image or video, or null
  children: ReactNode // main content incl. top share, gallery, body, downloads
  after: ReactNode // below article engagement, tags, author, adjacent, related and comments
  sidebar: ReactNode // extra editor picks or null
}
