import type { PayloadRequest } from 'payload'
import { contentLocale } from '../../i18n/locale'
import { sitePack } from '../../site-pack'

// Keep a bundled publication's language even if its reader interface changes.
const defaultTag = sitePack.keepBundledIdentity ? sitePack.locale : contentLocale.tag
const names = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' })

export function searchLanguage(value?: string | null) {
  const language = value?.trim() || defaultTag
  if (/^(km(?:-KH)?|khmer|ខ្មែរ)$/iu.test(language)) return 'Khmer'
  // Names in any script are valid too. Avoid treating a name like "English"
  // as an unknown seven-letter language code.
  try {
    const tag = new Intl.Locale(language).baseName
    const name = names.of(tag)
    if (name) return name
  } catch {
    // A written language name need not be a locale tag.
  }
  return language
}

export function validateSearchLanguage(value?: string | null) {
  if (value != null && typeof value !== 'string') return 'Enter a language name or tag.'
  const name = value?.trim()
  if (!name || (name.length <= 80 && /^\p{L}[\p{L}\p{M}\p{N} ()’'\u002d]*$/u.test(name))) return true
  return 'Enter a language name or language tag, such as Spanish, العربية or pt-BR.'
}

export async function searchSettings(req: PayloadRequest) {
  const settings = await req.payload.findGlobal({
    slug: 'siteSettings',
    depth: 0,
    select: { aiSearchLanguage: true, aiSummaryMode: true },
    req,
  })
  const language = searchLanguage(settings.aiSearchLanguage)
  return {
    language,
    autoSummary: settings.aiSummaryMode
      ? settings.aiSummaryMode === 'automatic'
      : contentLocale.language === 'km' && language === 'Khmer',
  }
}
