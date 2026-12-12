import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { message } from '../src/i18n'
import { readerThemes, resolveReaderTheme } from '../src/themes/settings'
import { layouts } from '../src/themes'
import { outline, toStory } from '../src/themes/story'

const post = {
  id: 15,
  title: 'An afternoon together',
  slug: 'an-afternoon',
  authors: [{ name: 'A. Field' }, { email: 'private@example.org' }],
  counters: { viewsTotal: 42, commentsTotal: 1, sharesTotal: 3 },
  readingTime: 5,
  featuredImage: { url: '/meadow.jpg', alt: 'A meadow' },
  content: {
    root: {
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'inlineBlock', fields: { blockType: 'bibleVerse', reference: 'Psalm 23:1' } },
          ],
        },
      ],
    },
  },
}

test('an empty selection preserves an installation layout and defaults to Journal elsewhere', () => {
  for (const value of [undefined, null, '', 'missing', 'constructor', '__proto__']) {
    assert.equal(resolveReaderTheme(value), 'journal')
    assert.equal(resolveReaderTheme(value, true), null)
  }
  assert.deepEqual(Object.keys(layouts), Object.keys(readerThemes))
  for (const key of Object.keys(layouts)) assert.equal(resolveReaderTheme(key, true), key)
})

test('the story projection respects visibility and omits private author fields', () => {
  const story = toStory(post, { showImages: true, showViews: true, showDuration: true })
  assert.equal(story.author, 'A. Field')
  assert.equal(story.passage, 'Psalm 23:1')
  assert.equal(story.image?.src, '/meadow.jpg')
  assert.ok(story.views && story.readingTime)
  const hidden = toStory(post, { showImages: false, showViews: false, showDuration: false })
  assert.equal(hidden.views, undefined)
  assert.equal(hidden.readingTime, undefined)
  assert.equal(hidden.image, undefined)
  assert.doesNotMatch(JSON.stringify(hidden), /private@example/)
})

test('the outline targets repeated multilingual headings without changing stored content', () => {
  const heading = {
    type: 'heading',
    children: [{ text: 'ទី១ ' }, { type: 'link', children: [{ text: 'بداية' }] }],
  }
  const data = {
    root: {
      children: [heading, { type: 'paragraph' }, { type: 'heading', children: [] }, heading],
    },
  }
  const result = outline(data)
  assert.deepEqual(result.headings, [
    { id: 'section-1', text: 'ទី១ بداية' },
    { id: 'section-2', text: 'ទី១ بداية' },
  ])
  assert.equal('readerId' in heading, false)
  assert.match(JSON.stringify(result.data), /"readerId":"section-2"/)
})

for (const [name, { Home, Article }] of Object.entries(layouts)) {
  test(name + ' renders a single story, the shared article slots and an optional feed', () => {
    const lead = toStory(post, { showImages: false, showViews: false, showDuration: false })
    const props = {
      siteName: 'The Meadow',
      headline: 'Notes from the field',
      eyebrow: message('featured'),
      description: '',
      lead,
      posts: [],
      featured: [],
      ranked: [],
      newsletter: null,
    }
    const home = renderToStaticMarkup(<Home {...props} />)
    assert.ok(home.includes(lead.title))
    assert.doesNotMatch(home, /<img\b|private@example|undefined/)
    const other = { ...lead, id: 2, title: 'A second story', href: '/another/' }
    const feed = renderToStaticMarkup(
      <Home {...props} posts={[other]} ranked={[other]} newsletter={<form id="signup" />} />,
    )
    assert.ok(feed.includes(other.title))
    assert.match(feed, /id="signup"/)
    const article = renderToStaticMarkup(
      <Article
        story={lead}
        headings={[]}
        meta="article-meta"
        hero="article-hero"
        after="article-after"
        sidebar="article-sidebar"
      >
        article-body
      </Article>,
    )
    for (const slot of ['meta', 'hero', 'body', 'after', 'sidebar'])
      assert.ok(article.includes('article-' + slot), slot)
    assert.equal((article.match(/<h1\b/g) || []).length, 1)
  })
}
