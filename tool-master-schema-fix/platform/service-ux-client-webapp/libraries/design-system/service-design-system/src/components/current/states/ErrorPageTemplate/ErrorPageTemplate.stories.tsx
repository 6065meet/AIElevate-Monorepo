import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { ErrorPageTemplateSelectors } from '@/service-design-system/selectors/components'
import { ErrorPageTemplate } from './ErrorPageTemplate'

export default {
  component: ErrorPageTemplate,
  parameters: {
    docs: {
      description: {
        component:
          'Full-page error layout with title, subtitle, optional support-link slot, an action button, and an illustration slot. Renders into a document.body portal unless embedded. The platform passes its Lottie animation (with fallback handling), contact-support link and theme head template through the slots.'
      }
    }
  },
  argTypes: {
    title: { control: 'text' },
    subtitle: { control: 'text' },
    buttonText: { control: 'text' }
  }
} satisfies Meta<typeof ErrorPageTemplate>

type Story = StoryObj<typeof ErrorPageTemplate>

export const Embedded: Story = {
  args: {
    // Embedded so the story does not portal a fixed full-screen overlay
    embedded: true,
    title: 'Page not found',
    subtitle: 'The page you are looking for does not exist.',
    buttonText: 'Go back',
    animation: (
      <div className="flex items-center justify-center h-64 text-6xl">404</div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.getByTestId(ErrorPageTemplateSelectors.container)
    ).toBeInTheDocument()
    expect(canvas.getByText('Page not found')).toBeInTheDocument()
    expect(canvas.getByRole('button')).toHaveTextContent('Go back')
  }
}
