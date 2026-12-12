import { launch, url, envFile, secret } from './setup/runner.mjs'

launch({
  id: 'blog',
  node: 242201,
  marker: '.installation-pack-required.json',
  guard: ['.postgres-data', '.local/media', 'site-overrides.json'],
  ports: { web: 3051, db: 5432 },
  options: ['locale'],
  locales: ['en', 'km', 'es', 'ar'],
  tools: ['pnpm'],
  compose: ['-f', 'docker-compose.yml'],
  configure({ web, db }, { locale = 'en' }) {
    const password = secret()
    envFile(
      '.env',
      {
        PAYLOAD_SECRET: secret(),
        PORT: web,
        NEXT_PUBLIC_SERVER_URL: url(web),
        MEDIA_STORAGE: 'local',
        NEXT_PUBLIC_SITE_LOCALE: locale,
        BLOG_DB_PORT: db,
        BLOG_DB_PASSWORD: password,
        PAYLOAD_DISABLE_DB_PUSH: 'true',
        DATABASE_URI: 'postgresql://payload:' + password + '@127.0.0.1:' + db + '/payload',
      },
      '.env.example',
    )
  },
  install: (run) => run('Installing Blog', ['pnpm', 'install', '--frozen-lockfile']),
  async prepare({ run }) {
    for (const task of ['migrate', 'check:schema', 'generate:types', 'generate:importmap'])
      await run(task, ['pnpm', task], { extra: { PAYLOAD_DISABLE_DB_PUSH: 'true' } })
  },
  start: ({ run, ports }) =>
    run('Starting Blog', ['pnpm', 'exec', 'next', 'dev', '-H', '127.0.0.1', '-p', String(ports.web)], {
      service: true,
      extra: { PAYLOAD_DISABLE_DB_PUSH: 'true' },
    }),
  checks: ({ web }) => [
    ['Database', web, '/readyz/'],
    ['Health', web, '/healthz/'],
    ['Blog', web, '/'],
    ['Admin', web, '/admin/'],
  ],
  next: 'Create your first administrator in Admin. Choose the reader theme in Site Settings.',
})
