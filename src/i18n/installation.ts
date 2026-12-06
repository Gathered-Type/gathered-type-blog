import 'server-only'

import { sitePack } from '../site-pack'
import { formatMessage, message, siteLocale } from './index'
import type { MessageKey } from './types'

export function installationMessage(key: MessageKey, ...values: Array<string | number>): string {
  const overrides = sitePack.readerMessageOverrides
  const text = overrides?.[siteLocale.tag]?.[key] ??
    overrides?.[siteLocale.language]?.[key] ??
    overrides?.en?.[key]
  return text === undefined ? message(key, ...values) : formatMessage(text, ...values)
}
