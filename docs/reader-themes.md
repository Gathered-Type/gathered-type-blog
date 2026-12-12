# Reader themes

Open **Settings → Site Settings → Reader theme** in Payload, choose a theme and save. The choice applies to the whole blog. Clearing it restores Journal on a standard installation. An installation that supplies its own reader in its site pack keeps that layout when the field is empty. Theme changes preserve content, links and media. They use the existing layout cache invalidation, so an external cache may keep an older page until it expires.

| Theme | Homepage | Reading experience |
| --- | --- | --- |
| Journal | A publication introduction, featured article and dated reading lists | A serif column with a section index on longer articles |
| Desk | Lead article, supporting stories and a compact news grid | A wide article with a companion column |
| Reading Room | A dark masthead and an arched featured photograph | Reading progress, text sizing and a section menu |
| Open Bible | An illustrated opening and links by passage or category | A passage reference and section index when available |
| Notebook | A personal introduction and dated entries | A centered title and a book-like text column |
| Landscape | A full-width cover with manual story controls | A split title and image above a narrow reading column |
| Clear | A lead article and a short list of recent stories | A spacious article with a scroll progress indicator |

The header, search, archive cards, footer and reader controls inherit the chosen palette and typography. Readers can choose light, dark or their system appearance on their device. An uploaded logo replaces the text masthead. Leaving the bundled accent color unchanged lets each theme use its own palette.

## Configure the homepage

Publish an article to populate the homepage. In **Homepage Settings**, put the lead article first in **Featured Posts**. When no selected article is published yet, the latest published article leads. Additional selections appear according to the layout. Set the publication introduction for Journal or Notebook. For Open Bible, add inline Bible verse references in the editor. Section menus use headings in the article body.

## Choose reader features

**Site Settings → Reader features** controls featured photos, displayed view counts, reading time, the author profile below articles, homepage rankings and configured newsletter forms. Views still count when the number is hidden. These switches control presentation. They do not restrict API access, change social previews, remove media embedded in an article or disable archive URLs.

Use **Post Settings** for sharing, reactions, voting, comments, previous and next links, related stories and editorial picks. Configure the newsletter integration before enabling signup forms.

## Languages and maintenance

Follow the [localization guide](localization.md) for the reader, content and admin languages. Theme names are stable across locales. Translate editorial text such as the tagline and custom menu labels in the CMS. Reader controls use the shared catalogs. New admin labels live in `src/i18n/reader-settings.ts`. The build serves the bundled font files locally and includes their notices at `/fonts/reader-licenses.txt`.

For an existing database, run `pnpm migrate` and `pnpm check:schema` before building. To add a theme, register its stable value in `src/themes/settings.ts`, implement the home and article contracts in `src/themes/types.ts`, and register both components in `src/themes/index.ts`. Add a header mark and scope the stylesheet to its root theme attribute. Import that stylesheet from the reader layout. Generate and review a migration for the new select value. Run `pnpm test:localization` to check every theme against the shared contracts.
