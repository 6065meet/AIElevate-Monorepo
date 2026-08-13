import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, waitFor, within } from 'storybook/test'
import { AvatarSelectors } from '@/service-design-system/selectors/components/Avatar'
import { Avatar, type AvatarProps, USER_AVATAR_DEFAULT } from './Avatar'

export default {
  //title: 'Design System/Avatar',
  component: Avatar,
  argTypes: {
    src: {
      control: {
        type: 'text'
      },
      description: 'Image source URL'
    },
    alt: {
      control: {
        type: 'text'
      },
      description: 'Alternative text for the image'
    },
    fallback: {
      control: {
        type: 'text'
      },
      description:
        'Fallback content to display when image fails to load. Often this is the initials of the user, but it can be anything. By default it is shown while the image is loading, but you can delay that with the `fallbackDelayMs` prop.'
    },
    fallbackDelayMs: {
      control: {
        type: 'number'
      },
      description:
        'Delay in milliseconds before showing the fallback content. By default it is 0.'
    },
    onLoadingStatusChange: {
      action: 'loadingStatusChange',
      description:
        'Callback function that is called when the loading status of the image changes. This is useful for tracking the loading status of the image.'
    },
    onLoad: {
      action: 'load',
      description:
        'Callback function that is called when the image has loaded successfully. This is useful for tracking the loading status of the image.'
    },
    onError: {
      action: 'error',
      description:
        'Callback function that is called when the image fails to load. This is useful for tracking the loading status of the image.'
    },
    className: {
      control: {
        type: 'text'
      },
      description:
        'Additional class names to apply to the avatar. This is useful for styling the avatar.'
    },
    fallbackClassName: {
      control: {
        type: 'text'
      },
      description:
        'Additional class names to apply to the fallback content. This is useful for styling the fallback content.'
    }
  },
  render: (args, context) => <Avatar {...args} />,
  decorators: [withActions]
} satisfies Meta<typeof Avatar>
const FAKE_SRC =
  'data:image/jpeg;base64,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'

const ARBITRARY_FAKE_SRC =
  'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2040%2040%22%3E%3Crect%20width%3D%2240%22%20height%3D%2240%22%20rx%3D%2220%22%20fill%3D%22%23f59e0b%22/%3E%3Ccircle%20cx%3D%2220%22%20cy%3D%2216%22%20r%3D%226%22%20fill%3D%22%23fff7ed%22/%3E%3Cpath%20d%3D%22M10%2031c2.8-5.4%207.1-8%2010-8s7.2%202.6%2010%208%22%20stroke%3D%22%23fff7ed%22%20stroke-width%3D%224%22%20stroke-linecap%3D%22round%22/%3E%3C/svg%3E'

const BROKEN_SRC = '/does/not/exist.jpg'
/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: AvatarProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const src = args.src
  const fallback = args.fallback || USER_AVATAR_DEFAULT
  const fallbackDelayMs = args.fallbackDelayMs || 0

  const avatar = canvas.getByTestId(AvatarSelectors.container)
  expect(avatar).not.toBeNull()
  const getStatus = () => {
    const status = avatar.getAttribute('data-loading-status')
    return status
  }
  const isDoneLoading = () => {
    const status = getStatus()
    return status === 'loaded' || status === 'error'
  }
  const waitForTerminalLoadingStatus = async (timeout: number) => {
    await waitFor(
      () => {
        expect(isDoneLoading()).toBeTruthy()
      },
      { timeout }
    )

    return getStatus()
  }
  const expectLoadedImage = async (finalStatus: string | null) => {
    expect(finalStatus).toBe('loaded')
    const image = canvas.getByRole('img', { hidden: true })
    expect(image).toBeInTheDocument()
    expect(image).toHaveAttribute('alt', args.alt)
    expect(image).toHaveAttribute('src', src)
  }
  const expectErrorAndFallback = async (finalStatus: string | null) => {
    expect(finalStatus).toBe('error')
    if (fallbackDelayMs > 0) {
      await waitFor(
        () => {
          const fallbackElement = canvas.getByText(fallback.toString())
          expect(fallbackElement).toBeInTheDocument()
        },
        { timeout: fallbackDelayMs + 100 }
      )
    }
    if (fallback.toString() !== '[object Object]') {
      const fallbackElement = canvas.getByText(fallback.toString())
      expect(fallbackElement).toBeInTheDocument()
    }
  }

  if (!src) {
    //expect the fallback to be there

    if (fallbackDelayMs > 0) {
      await waitFor(
        () => {
          const fallbackElement = canvas.getByText(fallback.toString())
          expect(fallbackElement).toBeInTheDocument()
        },
        { timeout: fallbackDelayMs + 100 }
      )
    }
    if (fallback.toString() !== '[object Object]') {
      const fallbackElement = canvas.getByText(fallback.toString())
      expect(fallbackElement).toBeInTheDocument()
    }
    return
  }

  if (src !== FAKE_SRC && src !== BROKEN_SRC) {
    const finalStatus = await waitForTerminalLoadingStatus(3000)

    if (finalStatus === 'loaded') await expectLoadedImage(finalStatus)
    else await expectErrorAndFallback(finalStatus)

    return
  }

  const finalStatus = await waitForTerminalLoadingStatus(1000)
  if (src === FAKE_SRC) await expectLoadedImage(finalStatus)
  else if (src === BROKEN_SRC) await expectErrorAndFallback(finalStatus)
}
export const Default: StoryObj<typeof Avatar> = {
  args: {
    src: FAKE_SRC,
    alt: 'Avatar Alternative Text',
    fallback: 'MJ'
  },
  play
}

export const DefaultFallback: StoryObj<typeof Avatar> = {
  args: {
    src: BROKEN_SRC,
    alt: 'Broken Image'
  },
  play
}

export const CustomFallback: StoryObj<typeof Avatar> = {
  args: {
    src: BROKEN_SRC,
    alt: 'Broken Image',
    fallback: 'MJ'
  },
  play
}

export const RandomAvatarTest: StoryObj<typeof Avatar> = {
  args: {
    src: ARBITRARY_FAKE_SRC,
    alt: 'Random Avatar',
    fallback: 'RA'
  },
  play
}

export const FallbackDelay: StoryObj<typeof Avatar> = {
  args: {
    src: '/does/not/exist.jpg',
    alt: 'Random Avatar',
    fallback: 'RA',
    fallbackDelayMs: 1000
  },
  play
}

export const NoSourceWithDefaultFallback: StoryObj<typeof Avatar> = {
  args: {},
  play
}

export const NoSourceWithCustomFallback: StoryObj<typeof Avatar> = {
  args: {
    fallback: 'NS'
  },
  play
}

export const FallbackClassName: StoryObj<typeof Avatar> = {
  args: {
    fallback: 'NS',
    fallbackClassName: 'text-black bg-red-500'
  },
  play
}
