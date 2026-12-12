import * as journal from './journal'
import * as desk from './desk'
import * as readingRoom from './reading-room'
import * as openBible from './open-bible'
import * as notebook from './notebook'
import * as landscape from './landscape'
import * as clear from './clear'
import type { ReaderTheme } from './settings'
import type { ArticleProps, HomeProps } from './types'
import type { ComponentType } from 'react'

export const layouts = {
  journal,
  desk,
  'reading-room': readingRoom,
  'open-bible': openBible,
  notebook,
  landscape,
  clear,
} satisfies Record<
  ReaderTheme,
  { Home: ComponentType<HomeProps>; Article: ComponentType<ArticleProps> }
>
