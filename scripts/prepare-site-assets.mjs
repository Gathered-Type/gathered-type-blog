import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { execFileSync } from 'node:child_process'

function assetNames(folder, root = folder) {
  if (!existsSync(folder)) return []
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return assetNames(path, root)
    if (!entry.isFile()) throw new Error(`Invalid bundled asset: ${path}`)
    return [relative(root, path)]
  }).sort()
}

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

export function prepareSiteAssets(root, generatedDir, sourceDir, sourceNames) {
  root = resolve(root)
  const assets = sourceNames ?? assetNames(sourceDir)
  const publicDir = join(root, 'public')
  const ledgerFile = join(generatedDir, 'assets.json')
  const previous = existsSync(ledgerFile) ? JSON.parse(readFileSync(ledgerFile, 'utf8')) : {}
  const next = {}
  const changes = new Map()
  const removals = []
  for (const name of new Set([...assets, ...Object.keys(previous)])) {
    const destination = resolve(publicDir, name)
    if (!destination.startsWith(publicDir + sep) || name.split(sep).some((part) => !part || part === '.' || part === '..')) {
      throw new Error(`Invalid public asset path: ${name}`)
    }
    for (let dir = dirname(destination); dir !== root; dir = dirname(dir)) {
      const entry = lstatSync(dir, { throwIfNoEntry: false })
      if (entry && !entry.isDirectory()) throw new Error(`Invalid public asset directory: ${dir}`)
    }
    const present = lstatSync(destination, { throwIfNoEntry: false })
    if (present && !present.isFile()) throw new Error(`Invalid public asset: ${name}`)
    const currentHash = present ? hash(readFileSync(destination)) : undefined
    const bytes = assets.includes(name) ? readFileSync(join(sourceDir, name)) : undefined
    const nextHash = bytes ? hash(bytes) : undefined
    if (nextHash) next[name] = nextHash
    if (currentHash === nextHash) continue
    const tracked = existsSync(join(root, '.git')) &&
      execFileSync('git', ['ls-files', '--', relative(root, destination)], { cwd: root }).length > 0
    if (tracked || (present && currentHash !== previous[name])) {
      throw new Error(`Refusing to change a tracked or unmanaged public asset: ${name}`)
    }
    if (bytes) changes.set(destination, bytes)
    else removals.push(destination)
  }
  for (const destination of removals) unlinkSync(destination)
  for (const [destination, bytes] of changes) {
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, bytes)
  }
  if (changes.size || removals.length || !existsSync(ledgerFile)) {
    writeFileSync(ledgerFile, JSON.stringify(next, null, 2) + '\n')
  }
  return assets
}
