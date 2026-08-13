import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { Box } from './Box'

const meta: Meta<typeof Box> = {
  component: Box,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Box is an unstyled layout primitive. It renders a `div` by default, supports a `component` prop to change the rendered element, and uses `className` for styling.'
      }
    }
  },
  argTypes: {
    component: {
      control: 'inline-radio',
      options: ['div', 'section', 'article', 'p', 'a']
    }
  }
}

export default meta

type Story = StoryObj<typeof Box>

export const Basics: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'By default, `Box` renders a plain `div` with no built-in visual styles.'
      }
    }
  },
  render: () => <Box testId="box-basic">Plain box content</Box>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const box = canvas.getByTestId('box-basic')

    expect(box).toBeVisible()
    expect(box.tagName).toBe('DIV')
  }
}

export const ComponentProp: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Use the `component` prop to render a different HTML element while continuing to style through `className`.'
      }
    }
  },
  render: () => (
    <Box
      component="section"
      className="rounded-sm border border-[var(--tokens-base-border)] bg-[var(--tokens-base-bg)] p-3 text-sm"
      testId="box-component-section"
    >
      This Box renders as a section element.
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const section = canvas.getByTestId('box-component-section')

    expect(section).toBeVisible()
    expect(section.tagName).toBe('SECTION')
    expect(section).toHaveClass('rounded-sm')
  }
}

export const AnchorComponent: Story = {
  name: 'Anchor component',
  parameters: {
    docs: {
      description: {
        story:
          'When rendering as an anchor via `component="a"`, Box accepts anchor-specific props like `href`.'
      }
    }
  },
  render: () => (
    <Box
      component="a"
      href="https://example.com"
      className="text-sm underline"
      testId="box-component-anchor"
    >
      Visit example
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const anchor = canvas.getByTestId('box-component-anchor')

    expect(anchor).toBeVisible()
    expect(anchor.tagName).toBe('A')
    expect(anchor).toHaveAttribute('href', 'https://example.com')
  }
}
