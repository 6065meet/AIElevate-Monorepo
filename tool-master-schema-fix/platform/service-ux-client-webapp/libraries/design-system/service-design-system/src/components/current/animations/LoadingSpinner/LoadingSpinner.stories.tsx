import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, within } from 'storybook/test'
import {
  LOADING_SPINNER_DEFAULTS,
  LoadingSpinner,
  type LoadingSpinnerProps
} from './LoadingSpinner'
export default {
  //title: 'Design System/LoadingSpinner',
  component: LoadingSpinner,
  render: args => (
    <div
      style={{
        width: '70vw',
        height: '70vh',
        position: 'absolute',
        top: '15vh',
        left: '15vw',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center'
      }}
    >
      <LoadingSpinner {...args} />
    </div>
  ),
  argTypes: {
    ariaLabel: {
      control: {
        type: 'text'
      },
      description: 'The text to use for the aria-label attribute.'
    },
    ariaLive: {
      control: 'select',
      options: [undefined, 'off', 'polite', 'assertive'],
      description: 'The value to use for the aria-live attribute.'
    },
    width: {
      control: {
        type: 'text'
      },
      description: 'The width of the loading animation.'
    },
    block: {
      control: 'select',
      options: [undefined, 'parent', 'screen'],
      description:
        'Choose to block the parent or the screen. Defaults to undefined, in which case the loading animation will not block anything and will just display statically.'
    }
  },
  parameters: {
    actions: {
      handles: []
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof LoadingSpinner>

const normalizeWhitespace = (text?: string) => text?.replace(/\s+/g, ' ').trim()
/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: LoadingSpinnerProps
  canvasElement: HTMLElement
}) => {
  const ariaLabel = normalizeWhitespace(args.ariaLabel?.toString())
  const parentShouldBeBody = args.block === 'screen'
  const container = parentShouldBeBody ? document.body : canvasElement
  const statusElement = within(container).getByRole('status')
  //expect the status element to exist
  expect(
    statusElement,
    'The LoadingSpinner component should render a status element with the role of status'
  ).toBeTruthy()

  if (ariaLabel !== undefined) {
    //expect argument ariaLabel as the aria-label
    expect(
      statusElement.getAttribute('aria-label'),
      'aria-label attribute should be set to the value of the ariaLabel prop'
    ).toEqual(ariaLabel)
  } else {
    //expect LOADING_SPINNER_DEFAULTS.ariaLabel as the aria-label
    expect(
      statusElement.getAttribute('aria-label'),
      'aria-label attribute should be set to the default value'
    ).toEqual(LOADING_SPINNER_DEFAULTS.ariaLabel)
  }

  const ariaLive = args.ariaLive
  if (ariaLive !== undefined) {
    //expect argument ariaLive as the aria-live
    expect(
      statusElement.getAttribute('aria-live'),
      'aria-live attribute should be set to the value of the ariaLive prop'
    ).toEqual(ariaLive)
  } else {
    //expect LOADING_SPINNER_DEFAULTS.ariaLive  as the aria-live
    expect(
      statusElement.getAttribute('aria-live'),
      'aria-live attribute should be set to the default value'
    ).toEqual(LOADING_SPINNER_DEFAULTS.ariaLive)
  }
  const widthOverride = args.width
  if (widthOverride !== undefined) {
    //expect argument width as the width
    expect(
      statusElement.style.width,
      'The width style property should be set to the value of the width prop'
    ).toEqual(widthOverride)
  } else {
    //expect LOADING_SPINNER_DEFAULTS.width as the width
    expect(
      statusElement.style.width,
      'The width style property should be set to the default value'
    ).toEqual(LOADING_SPINNER_DEFAULTS.width)
  }
}

// Type is wrapped over the StoryType

type Story = StoryObj<typeof LoadingSpinner>

export const Default: Story = {
  args: {},
  play
}
export const AriaLabelOverride: Story = {
  args: {
    ariaLabel: 'Custom aria-label'
  },
  play
}

export const WidthOverride: Story = {
  args: {
    ariaLabel: 'Custom width',
    width: '200px'
  },
  play
}
export const blockParent: Story = {
  render: args => (
    <div
      style={{
        width: '70vw',
        height: '70vh',
        position: 'absolute',
        top: '15vh',
        left: '15vw',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center'
      }}
    >
      <div className="bg-white text-black p-4 relative rounded-lg overflow-hidden">
        <p>This is the parent. It should be blocked.</p>
        <p>
          <strong>Important:</strong> When <code>block</code> is set to{' '}
          <em>parent</em>, the first relatively positioned ancestor will be
          blocked.
        </p>
        <LoadingSpinner {...args} />
      </div>
    </div>
  ),
  args: {
    ariaLabel: 'Block parent',
    block: 'parent'
  },
  play
}

export const blockScreen: Story = {
  render: args => (
    <div
      style={{ position: 'fixed', left: '50%', transform: 'translateX(20%)' }}
    >
      <p>This text should get blocked</p>
      <div
        className="bg-foreground text-background p-4 relative rounded-lg overflow-hidden"
        style={{ width: '50%' }}
      >
        <p>
          This is the parent. It <em>and the entire screen</em> should be
          blocked (well, the available screen in the browser window).
        </p>
        <p>
          The wrapper's <code>transform</code> property has purposefully been
          set to <code>translate(20%)</code> in order to demonstrate that the
          entire screen should still get blocked, because the loading element
          will be added to the body if <code>block</code> is set to{' '}
          <em>screen</em>
        </p>
        <LoadingSpinner {...args} />
      </div>
    </div>
  ),
  args: {
    ariaLabel: 'Block screen',
    block: 'screen'
  },
  play
}
