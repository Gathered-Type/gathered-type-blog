import { BookOpen, LibraryBig, Mountain, Newspaper, Sunrise, Wheat } from 'lucide-react'
import Link from 'next/link'
import { getPayload } from 'payload'
import config from '@payload-config'
import { message } from '@/i18n'
import { getSiteIdentity } from '@/lib/get-site-identity'
import { installationReader } from '@/site-pack/generated/reader'
import { navigation, type NavLink } from '@/themes/navigation'
import { HeaderSearch } from './header-search'
import { MobileNav } from './mobile-nav'
import { ThemeToggle } from './theme-toggle'

const marks = {
  journal: Wheat,
  desk: Newspaper,
  'reading-room': Sunrise,
  'open-bible': BookOpen,
  notebook: null,
  landscape: Mountain,
  clear: LibraryBig,
}

function Links({ items }: { items: NavLink[] }) {
  return items.map(({ href, label, newTab, children }, i) => {
    const link = (
      <Link
        key={i}
        href={href}
        prefetch={false}
        target={newTab ? '_blank' : undefined}
        rel={newTab ? 'noopener noreferrer' : undefined}
      >
        {label}
      </Link>
    )
    return children?.length ? (
      <details key={i}>
        <summary>{label}</summary>
        <div>
          {link}
          <Links items={children} />
        </div>
      </details>
    ) : (
      link
    )
  })
}

export async function SiteHeader() {
  const brand = await getSiteIdentity()
  if (!brand.readerTheme && installationReader) return <installationReader.Header />
  const { primaryLinks, utilityLinks } = await navigation(await getPayload({ config }))
  const Mark = marks[brand.readerTheme ?? 'journal']
  const fallback = (['latest', 'popular', 'hot', 'trending'] as const).map((key) => ({
    label: message(key),
    href: '/' + key + '/',
  }))
  const main = primaryLinks.length ? primaryLinks : fallback
  const utility = utilityLinks.length
    ? utilityLinks
    : primaryLinks.length && brand.readerTheme === 'journal'
      ? fallback
      : []
  return (
    <header id="top" className="reader-header">
      {!!utility.length && (
        <nav className="reader-utility" aria-label={message('browse')}>
          <Links items={utility} />
        </nav>
      )}
      <div className="reader-bar">
        <Link href="/" className="reader-brand">
          {brand.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logo} alt={brand.logoAlt} />
          ) : (
            <>
              {Mark && <Mark size={29} strokeWidth={1.65} aria-hidden />}
              <bdi>{brand.mastheadName}</bdi>
            </>
          )}
        </Link>
        <nav className="reader-nav" aria-label={message('primaryMenu')}>
          <Links items={main} />
        </nav>
        <div className="reader-tools">
          <div className="reader-search">
            <HeaderSearch />
          </div>
          <ThemeToggle />
          <MobileNav links={[...main, ...utility]} />
        </div>
      </div>
    </header>
  )
}
