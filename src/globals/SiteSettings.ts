import { searchLanguage, validateSearchLanguage } from '../lib/admin-ai/language'
import { readerLabels } from '../i18n/reader-settings'
import { readerThemes } from '../themes/settings'
import { hasInstallationReader } from '../site-pack/generated/reader-settings'
import { sitePack } from '../site-pack'
import type { GlobalConfig } from 'payload'

import { anyone } from '../access/anyone'
import { editorsAndAdmins } from '../access/roles'
import { validateContactInvitationUrl } from '../blocks/ContactInvitation'
import { revalidateLayoutPaths } from '../lib/revalidate'

export const SiteSettings: GlobalConfig = {
  slug: 'siteSettings',
  label: 'Site Settings',
  admin: {
    description: 'Site-wide identity, logo, accent color, and public shell defaults.',
    group: 'Settings',
  },
  access: {
    read: anyone,
    update: editorsAndAdmins,
  },
  hooks: {
    afterChange: [
      ({ context }) => {
        if (context.skipRevalidate || context.fromMigration) return
        revalidateLayoutPaths()
      },
    ],
  },
  fields: [
    {
      name: 'siteName',
      type: 'text',
      defaultValue: sitePack.name,
      required: true,
    },
    {
      name: 'tagline',
      type: 'text',
      defaultValue: sitePack.tagline || undefined,
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      admin: {
        description: 'Masthead, browser icon, and preview image. Sites using a custom name can leave this empty for a text masthead.',
      },
    },
    {
      name: 'aiSearchLanguage',
      type: 'text',
      label: 'AI writing language',
      maxLength: 80,
      validate: validateSearchLanguage,
      admin: {
        placeholder: searchLanguage(),
        description: `For article search descriptions and answer summaries. Enter a language name or tag, such as Spanish or pt-BR. Leave blank for ${searchLanguage()}. This does not change the site interface.`,
      },
    },
    {
      name: 'aiSummaryMode',
      type: 'select',
      label: 'AI answer summaries',
      options: [
        { label: 'Only when an editor requests a draft', value: 'manual' },
        { label: 'Also fill an empty summary on publication', value: 'automatic' },
      ],
      admin: {
        isClearable: true,
        placeholder: 'Use the site default',
        description: 'AI drafting sends article text to OpenRouter and may incur charges. Automatic summaries default to on for Khmer sites writing in Khmer and off elsewhere. Existing summaries are kept.',
      },
    },
    {
      name: 'readerTheme',
      type: 'select',
      label: readerLabels.theme,
      options: Object.entries(readerThemes).map(([value, label]) => ({ label, value })),
      admin: {
        isClearable: true,
        placeholder: hasInstallationReader
          ? ({ i18n }) => readerLabels.installation[i18n.language as keyof typeof readerLabels.installation] ?? readerLabels.installation.en
          : 'Journal',
        description: readerLabels.description,
      },
    },
    {
      type: 'collapsible',
      label: readerLabels.features,
      admin: { initCollapsed: true },
      fields: [
        { name: 'showFeaturedImages', type: 'checkbox', defaultValue: true, label: readerLabels.images },
        { name: 'showViewCounts', type: 'checkbox', defaultValue: true, label: readerLabels.views },
        { name: 'showReadingTime', type: 'checkbox', defaultValue: true, label: readerLabels.duration },
        { name: 'showAuthorBox', type: 'checkbox', defaultValue: true, label: readerLabels.author },
        { name: 'showRankings', type: 'checkbox', defaultValue: true, label: readerLabels.rankings },
        { name: 'showNewsletter', type: 'checkbox', defaultValue: true, label: readerLabels.newsletter },
      ],
    },
    {
      name: 'accentColor',
      type: 'text',
      defaultValue: sitePack.storedAccent,
      admin: {
        description: 'Six-digit hex color for public navigation and accents.',
      },
    },
    {
      name: 'articleContact',
      label: 'Article contact invitation',
      type: 'group',
      admin: {
        description: 'Defaults for Contact invitation blocks. Add a block in an article to show its link.',
      },
      fields: [
        {
          name: 'url',
          label: 'Contact URL',
          type: 'text',
          admin: { description: 'Full address of your chat or contact page.' },
          validate: validateContactInvitationUrl,
        },
        {
          name: 'linkText',
          type: 'text',
          admin: { description: 'Name the action and where it leads, such as “Message us on Messenger”.' },
        },
      ],
    },
  ],
}
