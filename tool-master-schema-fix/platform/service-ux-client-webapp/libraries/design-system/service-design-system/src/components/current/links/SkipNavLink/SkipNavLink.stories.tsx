import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { SkipNavLinkSelectors } from '@/service-design-system/selectors/components'
import { SkipNavLink } from './SkipNavLink'

const meta = {
  title: 'Current/links/SkipNavLink',
  component: SkipNavLink,
  parameters: {
    layout: 'padded'
  },
  tags: ['autodocs']
} satisfies Meta<typeof SkipNavLink>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: args => (
    <div>
      <SkipNavLink {...args} />
      <p>
        Press <kbd>Tab</kbd> to reveal the link — it stays visually hidden until
        keyboard-focused.
      </p>
      <main id="main-content">Main content landmark</main>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const link = canvas.getByTestId(SkipNavLinkSelectors.root)

    await expect(link).toBeInTheDocument()
    // In-page anchor semantics (no router involvement)
    await expect(link).toHaveAttribute('href', '#main-content')
    // Hidden at rest via sr-only
    await expect(link).toHaveClass('sr-only')
    await expect(link).toHaveTextContent('Skip to content')

    // Keyboard focus reveals it
    link.focus()
    await expect(link).toHaveFocus()
  }
}

export const CustomTarget: Story = {
  args: {
    targetId: 'custom-main'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const link = canvas.getByTestId(SkipNavLinkSelectors.root)
    await expect(link).toHaveAttribute('href', '#custom-main')
  }
}
