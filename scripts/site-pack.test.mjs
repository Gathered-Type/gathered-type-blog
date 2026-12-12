import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { prepareSite } from './prepare-site.mjs'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'installation-pack-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const defaults = join(root, 'src/site-pack')
  mkdirSync(defaults, { recursive: true })
  for (const name of ['defaults.json', 'default-fonts.css']) {
    cpSync(new URL(`../src/site-pack/${name}`, import.meta.url), join(defaults, name))
  }
  return root
}

test('a checkout without an installation marker resolves the public defaults', (t) => {
  const root = fixture(t)
  const { pack, assets } = prepareSite(root)
  assert.equal(pack.name, 'Gathered Type')
  assert.equal(pack.locale, 'en')
  assert.equal(pack.editorialTimeZone, 'UTC')
  assert.equal(pack.editorialUtcOffsetHours, 0)
  assert.equal(pack.editorialWindowStartHour, 8)
  assert.equal(pack.editorialWindowEndHour, 20)
  assert.equal(pack.adminTitleSuffix, ' — Gathered Type CMS')
  assert.equal(pack.adminIcon.url, '/favicon.svg')
  assert.equal(pack.accent, '#3c624c')
  assert.equal(pack.storageNamespace, 'gathered-type')
  assert.equal(pack.databaseBackupPrefix, 'gathered-type-blog')
  assert.deepEqual(assets, [])
  assert.match(readFileSync(join(root, 'src/site-pack/generated/reader-settings.ts'), 'utf8'), /hasInstallationReader = false/)
  assert.doesNotMatch(readFileSync(join(root, 'src/site-pack/generated/reader.ts'), 'utf8'), /private\//)
  assert.match(readFileSync(join(root, 'src/site-pack/generated/fonts.css'), 'utf8'), /@font-face/)
})

test('public overrides change only the named settings and retain bundled assets', (t) => {
  const root = fixture(t)
  cpSync(new URL('../src/site-pack/default-assets', import.meta.url),
    join(root, 'src/site-pack/default-assets'), { recursive: true })
  const original = prepareSite(root)
  const filename = join(root, 'site-overrides.json')
  writeFileSync(filename, JSON.stringify({
    editorialTimeZone: 'Etc/GMT+5',
    editorialTimeZoneLabel: 'UTC−05:00',
    editorialUtcOffsetHours: -5,
    readerDateFormat: { month: 'short' },
  }))
  const { pack, assets } = prepareSite(root)
  assert.deepEqual(pack, {
    ...original.pack,
    editorialTimeZone: 'Etc/GMT+5',
    editorialTimeZoneLabel: 'UTC−05:00',
    editorialUtcOffsetHours: -5,
    readerDateFormat: { ...original.pack.readerDateFormat, month: 'short' },
  })
  assert.deepEqual(assets, original.assets)
  for (const url of [pack.masthead, pack.adminIcon.url, pack.shareImage.url]) {
    assert.ok(existsSync(join(root, 'public', url.slice(1))), url)
  }
  writeFileSync(filename, '[]')
  assert.throws(() => prepareSite(root), /site-overrides\.json must be a JSON object/)
})

test('a required pack fails before writing defaults when any required file is absent', (t) => {
  const root = fixture(t)
  const marker = { files: ['pack.json', 'fonts.ts', 'theme.css', 'assets/mark.svg'], keys: ['name', 'locale'] }
  const requirement = join(root, '.installation-pack-required.json')
  writeFileSync(requirement, 'null')
  assert.throws(() => prepareSite(root), /Invalid required installation pack marker/)
  writeFileSync(requirement, JSON.stringify(marker))
  const brand = join(root, 'private/brand')
  mkdirSync(join(brand, 'assets'), { recursive: true })

  assert.throws(() => prepareSite(root), /private\/brand\/pack\.json/)
  writeFileSync(join(brand, 'pack.json'), '{"name":"Example"}')
  assert.throws(() => prepareSite(root), /private\/brand\/fonts\.ts/)
  writeFileSync(join(brand, 'fonts.ts'), "export const fontClassName = 'sample'\n")
  assert.throws(() => prepareSite(root), /private\/brand\/theme\.css/)
  writeFileSync(join(brand, 'theme.css'), ':root { color: green }')
  assert.throws(() => prepareSite(root), /private\/brand\/assets\/mark\.svg/)
  writeFileSync(join(brand, 'assets/mark.svg'), '<svg/>')
  assert.throws(() => prepareSite(root), /setting is missing or empty: locale/)

  writeFileSync(join(brand, 'pack.json'), '{"name":"Example","locale":"es"}')
  assert.equal(prepareSite(root).pack.locale, 'es')
  assert.equal(readFileSync(join(root, 'src/site-pack/generated/theme.css'), 'utf8'), ':root { color: green }')
})

test('failed installation preparation prevents every CLI job queue from starting', (t) => {
  const root = fixture(t)
  const scripts = join(root, 'scripts')
  mkdirSync(scripts)
  for (const name of ['prepare-site.mjs', 'prepare-site-assets.mjs']) {
    cpSync(new URL(`./${name}`, import.meta.url), join(scripts, name))
  }
  writeFileSync(join(root, '.installation-pack-required.json'), '{"files":["pack.json"]}')
  const bin = join(root, 'bin')
  mkdirSync(bin)
  writeFileSync(join(bin, 'cross-env'), '#!/bin/sh\ntouch jobs-started\n', { mode: 0o755 })
  const { scripts: commands } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const result = spawnSync('sh', ['-c', commands['jobs:run:cli']], {
    cwd: root, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  })
  assert.ok(result.status)
  assert.match(result.stderr, /private\/brand\/pack\.json/)
  assert.ok(!existsSync(join(root, 'jobs-started')))
})
