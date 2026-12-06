import active from './generated/pack'
import type { Metadata } from 'next'
import type { MessageKey } from '../i18n/types'

type Link = { label: string; href: string; children?: Link[] }
type SocialLink = { label: string; url: string; openInNewTab: boolean }

export interface SitePack {
  name: string
  locale: string
  editorialLocale: string
  editorialTimeZone: string
  editorialTimeZoneLabel: string
  editorialUtcOffsetHours: number
  editorialWindowStartDescription: string
  editorialWindowEndDescription: string
  scheduledDateLocale: string | null
  editorialWindowStartHour: number
  editorialWindowEndHour: number
  readerNumberLocale: string
  origin: string
  aliases?: string[]
  accent: string
  storedAccent: string
  tagline: string
  localName?: string
  adminName?: string
  title?: string
  description?: string
  homeDescription?: string
  footerDescription?: string
  footerSecondaryDescription?: string
  preserveReaderFormatting?: boolean
  footerCopyright?: string
  footerSocialLinks?: SocialLink[]
  primaryLinks?: Link[]
  masthead: string
  keepBundledIdentity?: boolean
  adminMark: string
  adminMarkVector?: { viewBox: string; path: string }
  adminSubtitle?: string
  adminTitleSuffix?: string
  adminIcon?: { rel: string; type: string; url: string }
  shareMark: string
  shareImage: { url: string; width: number; height: number }
  icons: Metadata['icons']
  socialSource: string
  shareFilenamePrefix: string
  storageNamespace: string
  databaseBackupPrefix: string
  alternateOrigins?: string[]
  imageHosts?: string[]
  catalogUrl?: string
  newsletterHost?: string
  newsletterLabel?: string
  formsOrigin?: string
  previousFormsVariable?: string
  downloadPath: string
  downloadCampaign?: string
  downloadConsentVersion?: string
  downloadProofKey?: string
  downloadPrivacyUrl?: string
  downloadConsentNote?: string
  downloadEmailOptIn?: string
  downloadPhoneOptIn?: string
  readerMessageOverrides?: Record<string, Partial<Record<MessageKey, string>>>
  bibleVersion?: string
  bibleReferenceExample?: string
  articleDownloadNotFound?: string
  openRouterAppName: string
  openRouterSlugPrompt?: string
  openRouterFaithfulness?: string
  openRouterDescriptionPrompt?: string
  openRouterAnswerPrompt?: string
}

export const sitePack: SitePack = active
