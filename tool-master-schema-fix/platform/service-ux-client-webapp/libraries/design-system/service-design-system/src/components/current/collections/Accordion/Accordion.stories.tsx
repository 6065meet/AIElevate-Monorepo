import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, userEvent, within } from 'storybook/test'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  type AccordionProps,
  AccordionTrigger
} from './Accordion'

export default {
  component: Accordion,
  argTypes: {
    type: {
      control: 'radio',
      options: ['single', 'multiple']
    },
    collapsible: {
      control: 'boolean'
    }
  },
  render: (props, context) => {
    const defaultProps = { type: 'single' as const, collapsible: true }
    const mergedProps = { ...defaultProps, ...props }

    if (context.viewMode === 'docs') {
      return (
        <Accordion {...mergedProps}>
          <AccordionItem value="item-1">
            <AccordionTrigger>Is it accessible?</AccordionTrigger>
            <AccordionContent>
              Yes. It adheres to the WAI-ARIA design pattern.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="item-2">
            <AccordionTrigger>Is it styled?</AccordionTrigger>
            <AccordionContent>
              Yes. It comes with default styles that matches the other
              components' aesthetic.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="item-3">
            <AccordionTrigger>Is it animated?</AccordionTrigger>
            <AccordionContent>
              Yes. It's animated by default, but you can disable it if you
              prefer.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )
    }
    return (
      <Accordion
        {...mergedProps}
        data-testid={context.viewMode === 'story' ? 'accordion' : undefined}
      >
        <AccordionItem value="item-1">
          <AccordionTrigger>Is it accessible?</AccordionTrigger>
          <AccordionContent>
            Yes. It adheres to the WAI-ARIA design pattern.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-2">
          <AccordionTrigger>Is it styled?</AccordionTrigger>
          <AccordionContent>
            Yes. It comes with default styles that matches the other components'
            aesthetic.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-3">
          <AccordionTrigger>Is it animated?</AccordionTrigger>
          <AccordionContent>
            Yes. It's animated by default, but you can disable it if you prefer.
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    )
  },
  decorators: [withActions]
} satisfies Meta<typeof Accordion>

const play = async ({
  canvasElement
}: {
  args: AccordionProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)

  // Find the accordion element
  const accordion = canvas.getByTestId('accordion')
  await expect(accordion).toBeVisible()

  // Check if accordion triggers are rendered
  const trigger1 = canvas.getByText('Is it accessible?')
  await expect(trigger1).toBeVisible()

  const trigger2 = canvas.getByText('Is it styled?')
  await expect(trigger2).toBeVisible()

  const trigger3 = canvas.getByText('Is it animated?')
  await expect(trigger3).toBeVisible()

  // Click the first trigger to open it
  await userEvent.click(trigger1)

  // Wait for animation and check if content is visible
  await new Promise(resolve => setTimeout(resolve, 300))
  const content1 = canvas.getByText(
    'Yes. It adheres to the WAI-ARIA design pattern.'
  )
  await expect(content1).toBeVisible()

  // Click the second trigger
  await userEvent.click(trigger2)

  // Wait for animation and check if content is visible
  await new Promise(resolve => setTimeout(resolve, 300))
  const content2 = canvas.getByText(
    "Yes. It comes with default styles that matches the other components' aesthetic."
  )
  await expect(content2).toBeVisible()
}

export const SingleCollapsible: StoryObj<typeof Accordion> = {
  args: {
    type: 'single',
    collapsible: true
  },
  play
} satisfies StoryObj<typeof Accordion>

export const SingleNotCollapsible: StoryObj<typeof Accordion> = {
  args: {
    type: 'single',
    collapsible: false,
    defaultValue: 'item-1'
  }
} satisfies StoryObj<typeof Accordion>

export const Multiple: StoryObj<typeof Accordion> = {
  args: {
    type: 'multiple'
  }
} satisfies StoryObj<typeof Accordion>

export const WithCustomStyling: StoryObj<typeof Accordion> = {
  args: {
    type: 'single',
    collapsible: true,
    className: 'w-full'
  },
  render: props => (
    <Accordion {...props}>
      <AccordionItem value="item-1" className="bg-blue-50 dark:bg-blue-950">
        <AccordionTrigger className="text-blue-600 dark:text-blue-400">
          Custom Styled Item 1
        </AccordionTrigger>
        <AccordionContent className="text-blue-800 dark:text-blue-200">
          This accordion item has custom styling applied.
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="item-2" className="bg-green-50 dark:bg-green-950">
        <AccordionTrigger className="text-green-600 dark:text-green-400">
          Custom Styled Item 2
        </AccordionTrigger>
        <AccordionContent className="text-green-800 dark:text-green-200">
          Each item can have its own styling.
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
} satisfies StoryObj<typeof Accordion>

export const LongContent: StoryObj<typeof Accordion> = {
  args: {
    type: 'single',
    collapsible: true
  },
  render: props => (
    <Accordion {...props}>
      <AccordionItem value="item-1">
        <AccordionTrigger>What is Lorem Ipsum?</AccordionTrigger>
        <AccordionContent>
          <p className="mb-2">
            Lorem Ipsum is simply dummy text of the printing and typesetting
            industry. Lorem Ipsum has been the industry's standard dummy text
            ever since the 1500s, when an unknown printer took a galley of type
            and scrambled it to make a type specimen book.
          </p>
          <p className="mb-2">
            It has survived not only five centuries, but also the leap into
            electronic typesetting, remaining essentially unchanged. It was
            popularised in the 1960s with the release of Letraset sheets
            containing Lorem Ipsum passages, and more recently with desktop
            publishing software like Aldus PageMaker including versions of Lorem
            Ipsum.
          </p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="item-2">
        <AccordionTrigger>Why do we use it?</AccordionTrigger>
        <AccordionContent>
          <p className="mb-2">
            It is a long established fact that a reader will be distracted by
            the readable content of a page when looking at its layout. The point
            of using Lorem Ipsum is that it has a more-or-less normal
            distribution of letters, as opposed to using 'Content here, content
            here', making it look like readable English.
          </p>
          <p>
            Many desktop publishing packages and web page editors now use Lorem
            Ipsum as their default model text, and a search for 'lorem ipsum'
            will uncover many web sites still in their infancy.
          </p>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
} satisfies StoryObj<typeof Accordion>

export const NestedElements: StoryObj<typeof Accordion> = {
  args: {
    type: 'single',
    collapsible: true
  },
  render: props => (
    <Accordion {...props}>
      <AccordionItem value="item-1">
        <AccordionTrigger>Features</AccordionTrigger>
        <AccordionContent>
          <ul className="list-disc pl-6 space-y-1">
            <li>Fully accessible</li>
            <li>Keyboard navigation support</li>
            <li>Smooth animations</li>
            <li>Dark mode compatible</li>
            <li>Customizable styling</li>
          </ul>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="item-2">
        <AccordionTrigger>Code Example</AccordionTrigger>
        <AccordionContent>
          <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded text-sm overflow-x-auto">
            <code>{`<Accordion type="single" collapsible>
  <AccordionItem value="item-1">
    <AccordionTrigger>
      Title
    </AccordionTrigger>
    <AccordionContent>
      Content
    </AccordionContent>
  </AccordionItem>
</Accordion>`}</code>
          </pre>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
} satisfies StoryObj<typeof Accordion>
