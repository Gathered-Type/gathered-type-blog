import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { prepareSiteAssets } from './prepare-site-assets.mjs'

const repoRoot = fileURLToPath(new URL('../', import.meta.url))
const marker = '.installation-pack-required.json'
const publicOverridesFile = 'site-overrides.json'
const readPack = (dir, filename) => JSON.parse(readFileSync(join(dir, filename), 'utf8'))

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

function mergeSettings(defaults, overrides) {
  const entries = Object.entries(overrides).map(([key, value]) => [
    key,
    Object.hasOwn(defaults, key) && isObject(defaults[key]) && isObject(value)
      ? mergeSettings(defaults[key], value)
      : value,
  ])
  return { ...defaults, ...Object.fromEntries(entries) }
}

// Shared by Next's configuration and the command-line entry points. The marker
// is outside the pack so losing just that directory cannot select public defaults.
export function prepareSite(root = repoRoot) {
  const defaultsDir = join(root, 'src/site-pack')
  const installationDir = join(root, 'private/brand')
  const generatedDir = join(defaultsDir, 'generated')
  const assetsDir = join(installationDir, 'assets')
  const defaults = readPack(defaultsDir, 'defaults.json')
  const expectsInstallation = existsSync(join(root, marker))
  const hasPublicOverrides = existsSync(join(root, publicOverridesFile))
  if (expectsInstallation && hasPublicOverrides) {
    throw new Error(`Remove ${publicOverridesFile} when a required installation pack is present`)
  }
  const required = expectsInstallation ? readPack(root, marker) : undefined
  if (expectsInstallation) {
    if (!Array.isArray(required?.files) || !required.files.includes('pack.json') ||
        (required.keys !== undefined && !Array.isArray(required.keys))) {
      throw new Error(`Invalid required installation pack marker: ${marker}`)
    }
    for (const file of required.files) {
      if (typeof file !== 'string' || !/^[\w.-]+(?:\/[\w.-]+)*$/.test(file) ||
          file.split('/').some((part) => part === '.' || part === '..')) {
        throw new Error(`Invalid required installation pack file: ${file}`)
      }
      const entry = lstatSync(join(installationDir, file), { throwIfNoEntry: false })
      if (!entry?.isFile() || entry.size === 0) {
        throw new Error(`Required installation pack file is missing or empty: private/brand/${file}`)
      }
    }
  }
  const overrides = existsSync(join(installationDir, 'pack.json'))
    ? readPack(installationDir, 'pack.json')
    : {}
  if (!isObject(overrides)) {
    throw new Error('Installation pack manifest must be a JSON object')
  }
  const publicOverrides = hasPublicOverrides ? readPack(root, publicOverridesFile) : {}
  if (!isObject(publicOverrides)) {
    throw new Error(`${publicOverridesFile} must be a JSON object`)
  }
  for (const key of required?.keys ?? []) {
    if (!Object.hasOwn(overrides, key) || overrides[key] == null || overrides[key] === '') {
      throw new Error(`Required installation pack setting is missing or empty: ${key}`)
    }
  }
  const configured = Object.keys(overrides).length > 0
  const pack = expectsInstallation ? { ...defaults, ...overrides } : mergeSettings(defaults, publicOverrides)
  const overridesFonts = configured && existsSync(join(installationDir, 'fonts.ts'))

  mkdirSync(generatedDir, { recursive: true })
  writeIfChanged(join(generatedDir, 'pack.ts'), `export default ${JSON.stringify(pack, null, 2)}\n`)
  const hasInstallationReader = configured && existsSync(join(installationDir, 'reader/index.ts'))
  writeIfChanged(join(generatedDir, 'reader-settings.ts'), `export const hasInstallationReader = ${hasInstallationReader}\n`)
  writeIfChanged(join(generatedDir, 'reader.ts'), hasInstallationReader
    ? "export { installationReader } from '../../../private/brand/reader'\n"
    : "export const installationReader: import('../../themes/installation').InstallationReader | undefined = undefined\n")
  // Explicit browser projection. Never spread the pack into this module.
  const browserSettings = {
    locale: pack.locale,
    preserveReaderFormatting: Boolean(pack.preserveReaderFormatting),
    storageNamespace: pack.storageNamespace,
    readerNumberLocale: pack.readerNumberLocale,
    readerDateFormat: pack.readerDateFormat,
    editorialDateFormats: pack.editorialDateFormats,
    editorialLocale: pack.editorialLocale,
    editorialTimeZone: pack.editorialTimeZone,
    editorialTimeZoneLabel: pack.editorialTimeZoneLabel,
  }
  writeIfChanged(join(generatedDir, 'browser.ts'), `export const browserSettings = ${JSON.stringify(browserSettings, null, 2)} as const\n`)
  for (const [filename, fallback] of [
    ['fonts.css', overridesFonts ? '' : readFileSync(join(defaultsDir, 'default-fonts.css'), 'utf8')],
    ['fonts.ts', "export const fontClassName = undefined\n"],
    ['icons.tsx', "export * from '../default-icons'\n"],
    ['theme.css', '/* Default theme tokens are in the application stylesheets. */\n'],
  ]) {
    const source = join(installationDir, filename)
    const data = configured && existsSync(source) ? readFileSync(source, 'utf8') : fallback
    writeIfChanged(join(generatedDir, filename), data)
  }
  const declaredAssets = required?.files.filter((name) => name.startsWith('assets/'))
    .map((name) => name.slice('assets/'.length))
  if (configured && !declaredAssets) {
    throw new Error('A configured installation needs a marker declaring its public assets')
  }
  const assets = configured
    ? prepareSiteAssets(root, generatedDir, assetsDir, declaredAssets)
    : prepareSiteAssets(root, generatedDir, join(defaultsDir, 'default-assets'))
  // Fontsource serves the font files through the bundler. Include each face's
  // copyright and license with the public assets shipped in the same build.
  if (root === repoRoot) {
    const { dependencies } = readPack(root, 'package.json')
    const licenses = Object.keys(dependencies)
      .filter((name) => name.startsWith('@fontsource/') || name.startsWith('@fontsource-variable/'))
      .map((name) => name + '\n' + readFileSync(join(root, 'node_modules', name, 'LICENSE'), 'utf8'))
    mkdirSync(join(root, 'public/fonts'), { recursive: true })
    writeIfChanged(join(root, 'public/fonts/reader-licenses.txt'), licenses.join('\n\n'))
  }
  return { pack, assets }
}

function writeIfChanged(filename, data) {
  if (!existsSync(filename) || readFileSync(filename, 'utf8') !== data) writeFileSync(filename, data)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) prepareSite()
