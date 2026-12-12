import type { ComponentType, ReactNode } from 'react'
import type { CardProps, PostCardPost } from '@/components/post-card'

export type InstallationArticleProps = {
  authors: {
    id?: number | string
    name?: string | null
    slug?: string | null
    email?: string | null
  }[]
  categories: { id?: number | string; name?: string | null; slug?: string | null }[]
  post: {
    title: string
    subtitle?: string | null
    excerpt?: string | null
    publishedAt?: string | null
    readingTime?: number | null
  }
  viewsTotal: number
  commentsTotal: number
  picks: PostCardPost[]
  children: ReactNode
}

export type InstallationReader = {
  Header: ComponentType
  Loading: ComponentType
  Home: ComponentType
  Card: ComponentType<CardProps>
  Article: ComponentType<InstallationArticleProps>
}
