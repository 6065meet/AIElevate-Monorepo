import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { BasicTagLink } from './BasicTagLink'

const meta = {
  component: BasicTagLink,
  parameters: { layout: 'padded' }
} satisfies Meta<typeof BasicTagLink>

export default meta

type Story = StoryObj<typeof meta>

/**
 * An external tag-link: the whole tag is the link, opens in a new tab, and the
 * external-link icon is rendered inside the tag.
 */
export const External = {
  args: {
    href: 'https://example.com',
    isExternal: true,
    variant: 'error',
    shape: 'tag',
    children: 'CO-50'
  },
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: 'CO-50' })
    await expect(link).toHaveAttribute('href', 'https://example.com')
    await expect(link).toHaveAttribute('target', '_blank')
    // The external-link icon is inside the tag pill, not floating beside it.
    await expect(link.querySelector('[data-variant] svg')).not.toBeNull()
  }
} satisfies Story

/** An in-app tag-link: same clickable tag, no new tab and no external icon. */
export const Internal = {
  args: {
    href: '/coverage/policy',
    variant: 'outline',
    shape: 'tag',
    children: 'Policy'
  },
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: 'Policy' })
    await expect(link).toHaveAttribute('href', '/coverage/policy')
    await expect(link).not.toHaveAttribute('target', '_blank')
  }
} satisfies Story
