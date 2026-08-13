import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, within } from 'storybook/test'
import { Surface } from '@/service-design-system/components/current/layout/Surface'
import { Skeleton, type SkeletonProps } from './Skeleton'

const DEFAULT_SKELETON_STORY_SIZE = 'h-4 w-[250px]'

function getStorySkeletonClassName(className: string | undefined): string {
  return className?.trim() ? className : DEFAULT_SKELETON_STORY_SIZE
}

export default {
  //title: 'Design System/Skeleton',
  component: Skeleton,
  parameters: {
    docs: {
      description: {
        component:
          'Skeleton does not define intrinsic dimensions. Consumers still need to provide height/width or rely on a sized parent layout. These stories inject example dimensions when none are supplied so the surface-aware color variants are visible.'
      }
    }
  },
  argTypes: {
    className: { control: 'text' },
    variant: {
      control: 'select',
      options: ['default', 'contrast']
    }
  },
  render: (args, context) => (
    <Surface variant="page" className="rounded-lg p-4">
      <div className="flex flex-col gap-3">
        {!args.className?.trim() && (
          <p className="max-w-[32rem] text-sm text-muted-foreground">
            Skeleton still needs explicit dimensions. This story applies an
            example line size so the surface-aware colors are visible.
          </p>
        )}
        <Skeleton
          {...args}
          className={getStorySkeletonClassName(args.className)}
          data-testid={context.viewMode === 'story' ? 'skeleton' : undefined}
        />
      </div>
    </Surface>
  ),
  decorators: [withActions]
} satisfies Meta<typeof Skeleton>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: SkeletonProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const skeleton = canvas.getByTestId('skeleton')
  expect(skeleton).not.toBeNull()

  if (args.className) {
    expect(skeleton).toHaveClass(args.className)
  }
}
export const Default: StoryObj<typeof Skeleton> = {
  args: {
    className: DEFAULT_SKELETON_STORY_SIZE
  },
  play
}

export const Contrast: StoryObj<typeof Skeleton> = {
  args: {
    variant: 'contrast',
    className: DEFAULT_SKELETON_STORY_SIZE
  },
  play
}

export const Circle: StoryObj<typeof Skeleton> = {
  args: {
    className: 'h-12 w-12 rounded-full'
  },
  play
}

export const Line: StoryObj<typeof Skeleton> = {
  args: {
    className: DEFAULT_SKELETON_STORY_SIZE
  },
  play
}

export const Card: StoryObj<typeof Skeleton> = {
  render: (args, context) => (
    <Surface variant="card" className="rounded-xl p-4">
      <div className="flex flex-col space-y-3" aria-busy="true">
        <Skeleton
          className="h-[125px] w-[250px] rounded-xl"
          aria-hidden="true"
        />
        <div className="space-y-2" aria-hidden="true">
          <Skeleton
            {...args}
            data-testid={context.viewMode === 'story' ? 'skeleton' : undefined}
            aria-hidden="true"
          />
          <Skeleton className="h-4 w-[200px]" aria-hidden="true" />
        </div>
      </div>
    </Surface>
  ),
  args: {
    className: DEFAULT_SKELETON_STORY_SIZE
  },
  play
}
