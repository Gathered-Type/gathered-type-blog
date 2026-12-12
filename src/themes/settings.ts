// Keep this data-only module safe for Payload's CLI and the browser.
export const readerThemes = {
  journal: 'Journal',
  desk: 'Desk',
  'reading-room': 'Reading Room',
  'open-bible': 'Open Bible',
  notebook: 'Notebook',
  landscape: 'Landscape',
  clear: 'Clear',
} as const

export type ReaderTheme = keyof typeof readerThemes
export const defaultReaderTheme: ReaderTheme = 'journal'

export function resolveReaderTheme(value: unknown, installation = false): ReaderTheme | null {
  if (typeof value === 'string' && Object.hasOwn(readerThemes, value)) return value as ReaderTheme
  return installation ? null : defaultReaderTheme
}
