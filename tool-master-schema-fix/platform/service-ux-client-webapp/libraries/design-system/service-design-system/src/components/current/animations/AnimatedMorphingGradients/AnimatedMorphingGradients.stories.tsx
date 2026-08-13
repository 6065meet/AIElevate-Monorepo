import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, within } from 'storybook/test'
import { usePrefersReducedMotion } from '@/service-design-system/hooks/usePrefersReducedMotion'
import { useWindowIsFocused } from '@/service-design-system/hooks/useWindowIsFocused'
import {
  AnimatedMorphingGradients,
  type AnimatedMorphingGradientsProps
} from './AnimatedMorphingGradients'

function checkIfUserPrefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
const checkIfWindowIsFocused = () => document.hasFocus()
const LIPSUM_LOTS = `Lorem ipsum dolor sit amet, consectetur adipiscing elit. Cras sollicitudin, ante et venenatis pellentesque, lectus neque ultricies tortor, in pharetra tellus eros a tellus. Mauris ac lobortis elit, vel imperdiet augue. Cras at tempor purus. Nam ut ultricies nulla. Donec ut lacus sed leo suscipit placerat eget et magna. Ut ut pharetra nunc, et porta dui. Suspendisse in leo eget arcu consequat tempus in vitae turpis.

Suspendisse potenti. Pellentesque iaculis at erat eget mollis. Pellentesque rhoncus interdum finibus. Aliquam volutpat, mi ac ullamcorper vestibulum, neque orci fermentum justo, in lobortis mi diam sit amet sapien. In hac habitasse platea dictumst. Morbi maximus vulputate lectus imperdiet tincidunt. Nam ornare risus in turpis porta, non tincidunt ipsum tristique. Phasellus sapien augue, cursus vel interdum vitae, elementum eu lacus. Interdum et malesuada fames ac ante ipsum primis in faucibus. Maecenas est turpis, pharetra eget justo sed, placerat tincidunt mi.

Sed euismod ligula a justo consequat tincidunt. Aenean nec leo diam. Phasellus at volutpat velit. Mauris nec ligula eu odio placerat congue. Curabitur eu est cursus, dictum massa vitae, egestas tortor. Suspendisse id molestie nunc. Mauris porta vestibulum mattis. Pellentesque habitant morbi tristique senectus et netus et malesuada fames ac turpis egestas. Nunc ac diam suscipit, congue massa in, iaculis orci. Nam fermentum et ipsum nec placerat.

Pellentesque feugiat quam sed justo laoreet lobortis. Sed aliquam, felis a blandit ultrices, urna sem euismod felis, nec condimentum dui augue vitae felis. Morbi gravida, ex non blandit sagittis, enim ex euismod orci, sed tincidunt neque eros vel libero. Nam quis sodales tellus. Suspendisse volutpat diam quis mi dictum, id euismod neque placerat. Ut sed elit vitae lacus dictum vulputate auctor volutpat leo. Phasellus mattis pulvinar lacus. Etiam ut lorem sed eros gravida congue. Vestibulum accumsan purus sed diam sodales, quis ornare odio suscipit. Maecenas sagittis nisi a viverra dictum. Phasellus eu turpis a tortor dictum maximus. Pellentesque habitant morbi tristique senectus et netus et malesuada fames ac turpis egestas. Nunc pellentesque congue purus quis hendrerit. Praesent sagittis bibendum ligula. Sed eu bibendum magna, eu aliquam neque. Nunc quis ex sem.

Aliquam iaculis dapibus magna, vel fermentum neque. Donec porta pretium mi. Pellentesque id nisl varius, ultricies libero sit amet, hendrerit enim. Proin id pellentesque magna. Aenean nec odio eleifend, gravida enim id, efficitur eros. Nullam aliquet vitae enim ac molestie. Cras metus tortor, efficitur et sagittis a, consectetur ac enim. Aliquam aliquet erat in condimentum lacinia. Aenean congue vel nisi et pretium. Nulla sit amet condimentum velit. Suspendisse vehicula urna dui, lobortis aliquet nibh porta ultricies. Morbi tristique, elit non porttitor bibendum, nibh tortor bibendum eros, sit amet egestas lacus dui vel augue. Fusce odio justo, feugiat eleifend lectus et, condimentum efficitur eros. Ut et metus ac diam laoreet commodo.`

export default {
  //title: 'Design System/AnimatedMorphingGradients',
  component: AnimatedMorphingGradients,
  render: args => (
    <div
      style={{
        width: '70vw',
        height: '70vh',
        position: 'absolute',
        top: '15vh',
        left: '15vw'
      }}
    >
      <AnimatedMorphingGradients {...args} />
    </div>
  ),
  argTypes: {
    children: {
      control: {
        type: 'text'
      },
      description: 'The text or other content to display.'
    },
    applyTextStyles: {
      control: 'inline-radio',
      options: [undefined, true, false],
      description: 'Whether to apply text styles to the children.'
    },
    width: {
      control: {
        type: 'text'
      },
      description: 'The width of the component.'
    },
    height: {
      control: {
        type: 'text'
      },
      description: 'The height of the component.'
    },
    gradients: {
      // hide this or make it not editable
      control: false,
      description:
        'An array of gradient circles to display. Each object can have a color override (if not overridden, the default one for the current gradient index will be used).'
    },
    interactive: {
      control: false,
      description:
        'An object representing the interactive bubble. If not provided, no interactive bubble will be shown. If provided, it will take the color if provided.'
    },
    isPaused: {
      control: 'boolean',
      description:
        'Whether to pause the animation. When true, the gradients will stop morphing and moving. The animation is also automatically paused when the user has prefers-reduced-motion set to "reduce" for accessibility.'
    }
  },
  parameters: {
    actions: {
      handles: []
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof AnimatedMorphingGradients>

const normalizeWhitespace = (text?: string) => text?.replace(/\s+/g, ' ').trim()
/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: AnimatedMorphingGradientsProps
  canvasElement: HTMLElement
}) => {
  if (!canvasElement) {
    throw new Error('Canvas element not found')
  }
  const text = normalizeWhitespace(args.children?.toString())
  if (text) {
    //find it by class name first, amg-children
    const textContainer = canvasElement.querySelector('.amg-children')
    expect(textContainer, 'Text container should be rendered').not.toBeNull()
    if (textContainer) {
      if (text !== '[object Object]') {
        // get the inner text of the text container
        const textContent = normalizeWhitespace(textContainer.textContent || '')

        expect(textContent, 'Text should be visible').toBe(
          text?.replace(/\s+/g, ' ').trim()
        )
      }

      const applyTextStyles = args.applyTextStyles
      if (applyTextStyles === false) {
        expect(
          textContainer,
          'Text should not have class amg-text when applyTextStyles is false'
        ).not.toHaveClass('amg-text')
      } else {
        expect(
          textContainer,
          'Text should have class amg-text when applyTextStyles is true'
        ).toHaveClass('amg-text')
      }
    }
  } else {
    // amg-children should not be rendered if there is no text
    expect(
      canvasElement.querySelector('.amg-children'),
      'No children supplied so there should not be an element with class amg-children'
    ).toBeNull()
  }
}

// Type is wrapped over the StoryType

type Story = StoryObj<typeof AnimatedMorphingGradients>

export const Default: Story = {
  args: {
    children: 'Pretty Nifty, eh?'
  },
  play
}
export const UnstyledText: Story = {
  args: {
    children: (
      <div className="flex flex-col gap-2 bg-background text-foreground p-4 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
        <p className="leading-[1.2]">
          Set applyTextStyles to false to not apply text styles, allowing you to
          style the text yourself. For this example, we're just adding a little
          box styled with tailwind classes which is centered in the middle and
          uses the background and foreground colors which respect dark/light
          mode setting.
        </p>
        <p className="leading-[1.2]">
          You'll notice that this text is set as a React element rather than
          just a string.
        </p>
      </div>
    ),
    applyTextStyles: false
  },
  play
}

export const NoText: Story = {
  args: {},
  play
}
export const Overflow: Story = {
  args: {
    children: LIPSUM_LOTS
  },
  play
}
export const OverflowNoChildrenStyles: Story = {
  args: {
    children: LIPSUM_LOTS,
    applyTextStyles: false
  },
  play
}

export const FullBrowserWidthAndHeight: Story = {
  args: {
    width: '100vw',
    height: '100vh',
    children: 'Full browser width and height'
  },
  // This is a workaround to make the story full screen because the body has some padding...
  render: args => (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        position: 'absolute',
        top: '0',
        left: '0'
      }}
    >
      <AnimatedMorphingGradients {...args} />
    </div>
  ),
  play
}
export const MultipleInstances: Story = {
  args: {
    children: 'Main instance (controlled by args)',
    fontSize: '2rem'
  },
  render: args => (
    <>
      <div
        style={{
          width: '33vw',
          height: '33vh',
          position: 'absolute',
          top: '0',
          left: '0'
        }}
      >
        <AnimatedMorphingGradients {...args} />
      </div>
      <div
        style={{
          position: 'absolute',
          top: '33vh',
          left: '33vw',
          width: '33vw',
          height: '33vh'
        }}
      >
        <AnimatedMorphingGradients fontSize="16px">
          Extra gradient with 16px fontSize
        </AnimatedMorphingGradients>
      </div>
      <div
        style={{
          position: 'absolute',
          top: '66vh',
          left: '66vw',
          width: '33vw',
          height: '33vh'
        }}
      >
        <AnimatedMorphingGradients fontSize="15px" applyTextStyles={false}>
          Extra gradient without text styles
        </AnimatedMorphingGradients>
      </div>
    </>
  ),
  play
}

export const PausedAnimation: Story = {
  args: {
    children: 'Animation is paused - gradients should not be moving',
    isPaused: true
  },
  play: async ({
    args,
    canvasElement
  }: {
    args: AnimatedMorphingGradientsProps
    canvasElement: HTMLElement
  }) => {
    await play({ args, canvasElement })

    // Check that the paused class is applied
    const amgElement = canvasElement.querySelector('.amg')
    expect(amgElement, 'AMG element should be rendered').not.toBeNull()
    if (amgElement) {
      expect(
        amgElement,
        'AMG element should have amg-paused class when isPaused is true'
      ).toHaveClass('amg-paused')
    }
  }
}

export const PausedVsRunning: Story = {
  args: {
    children: 'Left: Running | Right: Paused',
    fontSize: '1.5rem'
  },
  render: args => {
    const prefersReducedMotion = usePrefersReducedMotion()
    const windowIsFocused = useWindowIsFocused()
    return (
      <>
        <div
          style={{
            width: '50vw',
            height: '70vh',
            position: 'absolute',
            top: '15vh',
            left: '5vw',
            border: '2px solid rgba(255, 255, 255, 0.3)',
            borderRadius: '8px'
          }}
        >
          <AnimatedMorphingGradients {...args}>
            Running Animation
            <br /> motion: {prefersReducedMotion ? 'reduced' : 'normal'}
            <br /> window: {windowIsFocused ? 'focused' : 'not focused'}
          </AnimatedMorphingGradients>
        </div>
        <div
          style={{
            width: '50vw',
            height: '70vh',
            position: 'absolute',
            top: '15vh',
            left: '45vw',
            border: '2px solid rgba(255, 255, 255, 0.3)',
            borderRadius: '8px'
          }}
        >
          <AnimatedMorphingGradients {...args} isPaused={true}>
            Paused Animation
          </AnimatedMorphingGradients>
        </div>
      </>
    )
  },
  play: async ({
    args,
    canvasElement
  }: {
    args: AnimatedMorphingGradientsProps
    canvasElement: HTMLElement
  }) => {
    // Check both instances
    const amgElements = canvasElement.querySelectorAll('.amg')
    expect(amgElements, 'Two AMG elements should be rendered').toHaveLength(2)

    const prefersReducedMotion = checkIfUserPrefersReducedMotion()
    const windowIsFocused = checkIfWindowIsFocused()
    const shouldPause =
      args.isPaused || prefersReducedMotion || !windowIsFocused

    if (shouldPause) {
      // First element should not have paused class
      expect(
        amgElements[0],
        'First AMG element should not have amg-paused class'
      ).toHaveClass('amg-paused')
    } else {
      // First element should not have paused class
      expect(
        amgElements[0],
        'First AMG element should not have amg-paused class'
      ).not.toHaveClass('amg-paused')
    }

    // Second element should have paused class
    expect(
      amgElements[1],
      'Second AMG element should have amg-paused class'
    ).toHaveClass('amg-paused')
  }
}
