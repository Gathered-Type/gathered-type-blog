import {
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import type { Field } from 'payload'

export const postSearchField: Field = {
  name: 'meta',
  type: 'group',
  label: 'Search preview',
  fields: [
    OverviewField({}),
    MetaTitleField({ hasGenerateFn: true }),
    { name: 'description', type: 'textarea', admin: { hidden: true } },
    {
      name: 'seoGeoGenerator',
      type: 'ui',
      admin: { components: { Field: '/components/admin/SearchTextField#SearchTextField' } },
    },
    MetaImageField({ hasGenerateFn: false, relationTo: 'media' }),
    PreviewField({ hasGenerateFn: false }),
  ],
}
