import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { PageTitle } from './PageTitle'

// Play function to test PageTitle rendering and behavior
const pageTitlePlay = async ({
  canvasElement
}: {
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)

  // Get the heading element (should be h1)
  const heading = canvas.getByRole('heading', { level: 1 })

  // Check if the title is rendered
  await expect(heading).toBeInTheDocument()

  // Check if it's an h1 element
  await expect(heading.tagName.toLowerCase()).toBe('h1')

  // Check if it has the h4 styling (since PageTitle uses variant="h4")
  await expect(heading).toHaveClass('text-2xl')

  // Check for general heading classes
  await expect(heading).toHaveClass('font-semibold')
  await expect(heading).toHaveClass('tracking-tight')
}

const meta: Meta<typeof PageTitle> = {
  //title: 'Design System/Typography/PageTitle',
  component: PageTitle,
  argTypes: {
    children: {
      control: 'text',
      description: 'The content of the page title',
      table: {
        type: { summary: 'ReactNode' }
      }
    },
    className: {
      control: 'text',
      description: 'Additional CSS classes',
      table: {
        type: { summary: 'string' }
      }
    }
  }
}

export default meta
type Story = StoryObj<typeof PageTitle>

export const Default: Story = {
  args: {
    children: 'Page Title Example'
  },
  play: pageTitlePlay
}

export const WithCustomClass: Story = {
  args: {
    children: 'Page Title with Custom Class',
    className: 'text-primary underline'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const heading = canvas.getByRole('heading', { level: 1 })

    // Default checks
    await expect(heading).toBeInTheDocument()
    await expect(heading.tagName.toLowerCase()).toBe('h1')

    // Check custom classes
    await expect(heading).toHaveClass('text-primary')
    await expect(heading).toHaveClass('underline')
  }
}

export const LongPageTitle: Story = {
  args: {
    children:
      'This is a very long page title that might wrap to multiple lines on smaller screens'
  },
  play: pageTitlePlay
}

export const WithHTML: Story = {
  args: {
    children: (
      <>
        Page Title with <span className="text-primary">Highlighted</span> Text
      </>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const heading = canvas.getByRole('heading', { level: 1 })
    const highlightedText = canvas.getByText('Highlighted')

    // Check if both the heading and highlighted text are rendered
    await expect(heading).toBeInTheDocument()
    await expect(highlightedText).toBeInTheDocument()

    // Check if the highlighted text has the correct class
    await expect(highlightedText).toHaveClass('text-primary')
  }
}
