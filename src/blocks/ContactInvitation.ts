import type { Block } from 'payload'

import { contactInvitationHref } from '../lib/urls'

export function validateContactInvitationUrl(value: unknown): true | string {
  if (value == null || (typeof value === 'string' && !value.trim())) return true
  return Boolean(contactInvitationHref(value)) || 'Enter a valid HTTP or HTTPS URL.'
}

export const ContactInvitation: Block = {
  slug: 'contactInvitation',
  interfaceName: 'ContactInvitationBlock',
  labels: { singular: 'Contact invitation', plural: 'Contact invitations' },
  fields: [
    {
      name: 'heading',
      type: 'text',
      admin: { description: 'Leave blank to show just the contact link.' },
    },
    {
      name: 'linkText',
      type: 'text',
      admin: { description: 'Leave blank to use the link text in Site Settings.' },
    },
    {
      name: 'url',
      label: 'Contact URL',
      type: 'text',
      admin: { description: 'Leave blank to use the contact URL in Site Settings.' },
      validate: validateContactInvitationUrl,
    },
  ],
}
