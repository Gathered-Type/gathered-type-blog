import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buildIndex, search, searchKey, splitKhmer } from '../src/lib/search/khmer-search'
import { buildHighlightSnippet, searchKeyKhmer } from '../src/utilities/khmerSearch'

const ZWSP = '​'
const DA = '្ដ'
const TA = '្ត'

test('search keys drop invisible characters and write subscript da as subscript ta', () => {
  assert.equal(searchKey(`កូន${ZWSP}ឆ្មា‌­`), 'កូនឆ្មា')
  assert.equal(searchKey(`ក${DA}`), `ក${TA}`)
  assert.equal(searchKey('  BLUE  Lantern '), 'blue lantern')
  assert.equal(searchKeyKhmer(`ក${DA}${ZWSP}`), `ក${TA}`)
})

test('splits run-together Khmer into the fewest catalog words', () => {
  const vocabulary = new Set(['កុមារ', 'សៀវភៅ', 'កុ'])
  assert.deepEqual(splitKhmer('កុមារសៀវភៅ', vocabulary), ['កុមារ', 'សៀវភៅ'])
  assert.equal(splitKhmer('កុមារល្អ', vocabulary), null)
})

const books = [
  { id: 'a', title: `កុមារ${ZWSP}អាន${ZWSP}រឿង${ZWSP}សៀវភៅ`, body: 'A child reads a storybook' },
  { id: 'b', title: 'The Pattern of Rain', body: `ការ${ZWSP}ស${DA}ាប់` },
  { id: 'c', title: 'An Overcast Afternoon', body: 'the pattern of rain in a phrase' },
]
const index = buildIndex(books, (book) => [
  { weight: 4, text: book.title },
  { weight: 1, text: book.body },
])
const ids = (query: string) => search(index, query).map((book) => book.id)

test('finds Khmer typed without the stored zero-width spaces, as a phrase or as words', () => {
  assert.deepEqual(ids('កុមារអានរឿងសៀវភៅ'), ['a'])
  assert.deepEqual(ids('កុមារ សៀវភៅ'), ['a'])
  assert.deepEqual(ids('កុមារសៀវភៅ'), ['a'])
})

test('treats the two subscripts alike', () => {
  assert.deepEqual(ids(`ការស${TA}ាប់`), ['b'])
})

test('lists phrase matches first, then items with every word', () => {
  assert.deepEqual(ids('pattern of rain'), ['b', 'c'])
  assert.deepEqual(ids('the rain'), ['b', 'c'])
  assert.deepEqual(ids('nothing here'), [])
  assert.deepEqual(ids(''), ['a', 'b', 'c'])
})

test('highlights a match typed with the other subscript, keeping the stored letters', () => {
  const parts = buildHighlightSnippet(`ការស${DA}ាប់ភ្លេង`, [`ស${TA}ាប់`])
  assert.deepEqual(parts.filter((part) => part.match).map((part) => part.text), [`ស${DA}ាប់`])
})
