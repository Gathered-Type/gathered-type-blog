import type { UIFieldServerComponent } from 'payload'

import { searchSettings } from '../../lib/admin-ai/language'
import { SeoGeoGenerator } from './SeoGeoGenerator'

export const SearchTextField: UIFieldServerComponent = async ({ req }) => {
  const { language } = await searchSettings(req)
  return <SeoGeoGenerator language={language} />
}
