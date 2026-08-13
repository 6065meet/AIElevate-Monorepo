import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, within } from 'storybook/test'
import { Stack } from '@/service-design-system/components/current/layout/Stack'
import { Headline } from '@/service-design-system/components/current/typography/Headline'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  type CardProps,
  CardTitle
} from './Card'

export default {
  //title: 'Design System/Card',
  component: Card,
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: ['neutral', 'success', 'error']
    },
    bordered: { control: 'boolean' },
    heading: { control: 'text' },
    headingLevel: {
      control: { type: 'select' },
      options: [1, 2, 3, 4, 5, 6]
    },
    headingVariant: {
      control: { type: 'select' },
      options: ['heading', 'subheading', 'cardTitle', 'actionCardTitle']
    },
    children: { control: 'text' },
    className: { control: 'text' }
  },
  render: ({ children, ...props }, context) => {
    return (
      <Card
        {...props}
        data-testid={context.viewMode === 'story' ? 'card' : undefined}
      >
        {children}
      </Card>
    )
  },
  decorators: [withActions]
} satisfies Meta<typeof Card>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const CHILDREN_TEMPLATE = (
  <>
    <CardHeader>
      <CardTitle>
        <h3>Title</h3>
      </CardTitle>
      <CardDescription>Description</CardDescription>
    </CardHeader>
    <CardContent>
      <p>Content</p>
    </CardContent>
    <CardFooter>
      <p>Footer</p>
    </CardFooter>
  </>
)

const play = async ({
  args,
  canvasElement
}: {
  args: CardProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)

  // Find the card element
  const card = canvas.getByTestId('card')
  await expect(card).toBeVisible()

  // Check if the heading is rendered
  if (args.children) {
    // look for the test in CHILDREN_TEMPLATE
    const title = canvas.getByText('Title')
    await expect(title).toBeVisible()

    const description = canvas.getByText('Description')
    await expect(description).toBeVisible()

    const content = canvas.getByText('Content')
    await expect(content).toBeVisible()

    const footer = canvas.getByText('Footer')
    await expect(footer).toBeVisible()
  }
}

export const Default: StoryObj<typeof Card> = {
  args: {
    children: CHILDREN_TEMPLATE
  },
  play
} satisfies StoryObj<typeof Card>

export const ClassName: StoryObj<typeof Card> = {
  args: {
    className: 'bg-red-500 text-white dark:bg-purple-500 dark:text-black',
    children: CHILDREN_TEMPLATE
  },
  play
} satisfies StoryObj<typeof Card>

export const Bordered: StoryObj<typeof Card> = {
  args: {
    bordered: true,
    children: CHILDREN_TEMPLATE
  },
  play
} satisfies StoryObj<typeof Card>

export const BuiltInHeading: StoryObj<typeof Card> = {
  args: {
    heading: 'Built-in Card Title',
    children: (
      <CardContent>
        <p>Content</p>
      </CardContent>
    )
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    const card = canvas.getByTestId('card')
    await expect(card).toBeVisible()

    const heading = canvas.getByRole('heading', {
      name: 'Built-in Card Title'
    })
    await expect(heading).toBeVisible()

    const content = canvas.getByText('Content')
    await expect(content).toBeVisible()
  }
} satisfies StoryObj<typeof Card>

export const BuiltInHeadingOverrides: StoryObj<typeof Card> = {
  args: {
    heading: 'Overridden Built-in Title',
    headingLevel: 3,
    headingVariant: 'subheading',
    children: (
      <CardContent>
        <p>Content</p>
      </CardContent>
    )
  }
} satisfies StoryObj<typeof Card>

export const SuccessVariant: StoryObj<typeof Card> = {
  args: {
    variant: 'success',
    heading: 'Success Card',
    children: (
      <CardContent>
        <p>Success content</p>
      </CardContent>
    )
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    const card = canvas.getByTestId('card')
    await expect(card).toBeVisible()
    await expect(card).toHaveAttribute('data-variant', 'success')
    await expect(card).toHaveClass('bg-[var(--tokens-success-extra-light)]')
    await expect(card).toHaveClass('border-[var(--tokens-success-extra-light)]')

    const heading = canvas.getByRole('heading', {
      name: 'Success Card'
    })
    await expect(heading).toBeVisible()
  }
} satisfies StoryObj<typeof Card>

export const ErrorVariant: StoryObj<typeof Card> = {
  args: {
    variant: 'error',
    heading: 'Error Card',
    children: (
      <CardContent>
        <p>Error content</p>
      </CardContent>
    )
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    const card = canvas.getByTestId('card')
    await expect(card).toBeVisible()
    await expect(card).toHaveAttribute('data-variant', 'error')
    await expect(card).toHaveClass('bg-[var(--surface-card)]')
    await expect(card).toHaveClass('border-[var(--tokens-base-border)]')
    await expect(card).toHaveClass('dark:border-white/30')

    const heading = canvas.getByRole('heading', {
      name: 'Error Card'
    })
    await expect(heading).toBeVisible()
  }
} satisfies StoryObj<typeof Card>

export const ComposedTitleInBody: StoryObj<typeof Card> = {
  args: {
    children: (
      <CardContent>
        <Stack spacing={1}>
          <Headline variant="cardTitle">Composed Card Title</Headline>
          <p>Content</p>
        </Stack>
      </CardContent>
    )
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)
    const title = canvas.getByRole('heading', {
      name: 'Composed Card Title'
    })
    const content = canvasElement.querySelector(
      '[data-testid="card--content"]'
    ) as HTMLElement | null

    await expect(title).toBeVisible()
    await expect(content).not.toBeNull()

    if (!content) {
      return
    }

    const body = canvas.getByText('Content')
    const contentRect = content.getBoundingClientRect()
    const titleRect = title.getBoundingClientRect()
    const bodyRect = body.getBoundingClientRect()

    await expect(titleRect.top - contentRect.top).toBeGreaterThan(0)
    await expect(bodyRect.top - titleRect.bottom).toBeGreaterThan(0)
  }
} satisfies StoryObj<typeof Card>
