import type { Meta, StoryObj } from '@storybook/react-vite'
import { MenuIcon } from 'lucide-react'
import React from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, waitFor, within } from 'storybook/test'
import {
  Button,
  Checkbox,
  GridList,
  GridListItem
} from '@/service-design-system/index'
import {
  Popover,
  PopoverDialog,
  type PopoverProps,
  PopoverTrigger
} from './Popover'

export default {
  //title: 'Design System/Popover',
  component: Popover,
  argTypes: {
    offset: {
      control: {
        type: 'range',
        min: 0,
        max: 100,
        step: 1
      },
      description: 'Distance between the trigger and the popover in pixels'
    },
    crossOffset: {
      control: {
        type: 'range',
        min: 0,
        max: 100,
        step: 1
      },
      description: 'Additional offset in the cross axis'
    },
    shouldFlip: {
      control: {
        type: 'boolean'
      },
      description:
        'Whether the popover should flip its orientation when there is insufficient room'
    },
    onOpenChange: {
      action: 'onOpenChange'
    },
    placement: {
      options: ['top', 'bottom', 'start', 'end']
    }
  },
  render: (args, context) => (
    <div className="flex h-screen items-center justify-center">
      <PopoverTrigger>
        <Button>Open popover...</Button>
        <Popover {...args}>
          <PopoverDialog
            data-testid={
              context.viewMode === 'story' ? 'popover_dialog' : undefined
            }
          >
            <p>Lorem ipsum etc</p>
            <Checkbox>Test</Checkbox>
            <Checkbox>Interactivity</Checkbox>
          </PopoverDialog>
        </Popover>
      </PopoverTrigger>
    </div>
  ),
  decorators: [withActions]
} satisfies Meta<typeof Popover>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: PopoverProps
  canvasElement: HTMLElement
}) => {
  const canvas = within(canvasElement)
  const withinBody = within(document.body)
  const _trigger = canvas.getByRole('button')
  let popoverDialog = withinBody.queryByTestId('popover_dialog')
  expect(popoverDialog).toBeNull()
  //now let's click the button to open the popover
  const button = canvas.getByRole('button')
  button.click()
  //wait for the popover to appear
  await waitFor(() => {
    popoverDialog = withinBody.queryByTestId('popover_dialog')
    expect(
      popoverDialog,
      'Popover shows after first click of button'
    ).not.toBeNull()
  })

  //now click the button again to close the popover
  button.click()
  //wait for the popover to disappear
  await waitFor(() => {
    popoverDialog = withinBody.queryByTestId('popover_dialog')
    expect(
      popoverDialog,
      'Popover hides after second click of button'
    ).toBeNull()
  })
}
export const Default: StoryObj<typeof Popover> = {
  args: {},
  play
}

export const NoOffset: StoryObj<typeof Popover> = {
  args: {
    offset: 0
  },
  play
}

export const Offset: StoryObj<typeof Popover> = {
  args: {
    offset: 20
  },
  play
}

export const CrossOffset: StoryObj<typeof Popover> = {
  args: {
    crossOffset: 50
  },
  play
}

export const Top: StoryObj<typeof Popover> = {
  args: {
    placement: 'top'
  },
  play
}

export const Bottom: StoryObj<typeof Popover> = {
  args: {
    placement: 'bottom'
  },
  play
}

export const Start: StoryObj<typeof Popover> = {
  args: {
    placement: 'start'
  },
  play
}

export const End: StoryObj<typeof Popover> = {
  args: {
    placement: 'end'
  },
  play
}

export const DoNotFlip: StoryObj<typeof Popover> = {
  args: {
    shouldFlip: false
  },
  play
}

export const EdgeCutoff: StoryObj<typeof Popover> = {
  args: {
    placement: 'end',
    shouldFlip: true
  },
  render: (args, context) => (
    <div className="flex h-screen items-end justify-end p-4">
      <PopoverTrigger>
        <Button>Open popover near edge...</Button>
        <Popover {...args}>
          <PopoverDialog
            data-testid={
              context.viewMode === 'story' ? 'popover_dialog_edge' : undefined
            }
          >
            <div className="w-80 p-4">
              <h3 className="text-lg font-semibold mb-2">Wide Content</h3>
              <p className="mb-4">
                This popover has wide content that should cause it to extend
                beyond the viewport when positioned near the right edge.
              </p>
              <div className="space-y-2">
                <Checkbox>Option 1 with long text</Checkbox>
                <Checkbox>Option 2 with even longer text content</Checkbox>
                <Checkbox>Option 3 with very long descriptive text</Checkbox>
              </div>
            </div>
          </PopoverDialog>
        </Popover>
      </PopoverTrigger>
    </div>
  ),
  play: async ({
    args,
    canvasElement
  }: {
    args: PopoverProps
    canvasElement: HTMLElement
  }) => {
    const canvas = within(canvasElement)
    const withinBody = within(document.body)

    let popoverDialog = withinBody.queryByTestId('popover_dialog_edge')
    expect(popoverDialog).toBeNull()

    // Click the button to open the popover
    const button = canvas.getByRole('button')
    button.click()

    // Wait for the popover to appear
    await waitFor(() => {
      popoverDialog = withinBody.queryByTestId('popover_dialog_edge')
      expect(
        popoverDialog,
        'Popover shows after clicking button near edge'
      ).not.toBeNull()
    })

    // Check if popover is getting cut off by the viewport
    if (popoverDialog) {
      const rect = popoverDialog.getBoundingClientRect()
      const viewportWidth = window.innerWidth

      if (rect.right > viewportWidth) {
        console.warn(
          `Popover is cut off! Right edge at ${rect.right}px, viewport width is ${viewportWidth}px`
        )

        // Simulate a resize event after animation completes
        setTimeout(() => {
          window.dispatchEvent(new Event('resize'))
        }, 250)

        // Wait and check if position adjusts
        await waitFor(
          () => {
            const updatedRect = popoverDialog?.getBoundingClientRect()
            console.log(
              `After resize event - Right edge: ${updatedRect?.right}px, Viewport: ${viewportWidth}px`
            )
          },
          { timeout: 1000 }
        )
      }
    }
  }
}

export const InteractivePositioning: StoryObj<typeof Popover> = {
  args: {
    placement: 'end',
    shouldFlip: true
  },
  render: (args, context) => {
    const [position, setPosition] = React.useState<{
      horizontal: 'start' | 'center' | 'end'
      vertical: 'start' | 'center' | 'end'
    }>({ horizontal: 'center', vertical: 'center' })

    const [placement, setPlacement] = React.useState<
      'top' | 'bottom' | 'start' | 'end'
    >('end')
    const [shouldFlip, setShouldFlip] = React.useState(true)

    const getJustifyClass = () => {
      switch (position.horizontal) {
        case 'start':
          return 'justify-start'
        case 'center':
          return 'justify-center'
        case 'end':
          return 'justify-end'
        default:
          return 'justify-center'
      }
    }

    const getItemsClass = () => {
      switch (position.vertical) {
        case 'start':
          return 'items-start'
        case 'center':
          return 'items-center'
        case 'end':
          return 'items-end'
        default:
          return 'items-center'
      }
    }

    return (
      <div className="h-screen flex flex-col">
        {/* Position Controls */}
        <div className="p-4 bg-gray-100 border-b space-y-3">
          <h3 className="font-semibold">Test Position & Placement</h3>
          <div className="flex gap-6 flex-wrap">
            <div className="space-y-2">
              <span className="text-sm font-medium">
                Trigger Position - Horizontal:
              </span>
              <div className="flex gap-2">
                {(['start', 'center', 'end'] as const).map(pos => (
                  <Button
                    key={pos}
                    size="sm"
                    variant={
                      position.horizontal === pos ? 'default' : 'outline'
                    }
                    onClick={() =>
                      setPosition(prev => ({ ...prev, horizontal: pos }))
                    }
                  >
                    {pos}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium">
                Trigger Position - Vertical:
              </span>
              <div className="flex gap-2">
                {(['start', 'center', 'end'] as const).map(pos => (
                  <Button
                    key={pos}
                    size="sm"
                    variant={position.vertical === pos ? 'default' : 'outline'}
                    onClick={() =>
                      setPosition(prev => ({ ...prev, vertical: pos }))
                    }
                  >
                    {pos}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium">Popover Placement:</span>
              <div className="flex gap-2">
                {(['top', 'bottom', 'start', 'end'] as const).map(place => (
                  <Button
                    key={place}
                    size="sm"
                    variant={placement === place ? 'default' : 'outline'}
                    onClick={() => setPlacement(place)}
                  >
                    {place}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium">Should Flip:</span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={shouldFlip ? 'default' : 'outline'}
                  onClick={() => setShouldFlip(true)}
                >
                  true
                </Button>
                <Button
                  size="sm"
                  variant={!shouldFlip ? 'default' : 'outline'}
                  onClick={() => setShouldFlip(false)}
                >
                  false
                </Button>
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-600">
            Position: {position.horizontal}-{position.vertical} | Placement:{' '}
            {placement} | ShouldFlip: {shouldFlip ? 'true' : 'false'}
          </p>
        </div>

        {/* Popover Container */}
        <div
          className={`flex-1 flex p-4 ${getJustifyClass()} ${getItemsClass()}`}
        >
          <PopoverTrigger>
            <Button>
              Open popover ({position.horizontal}-{position.vertical},{' '}
              {placement})
            </Button>
            <Popover placement={placement} shouldFlip={shouldFlip}>
              <PopoverDialog
                data-testid={
                  context.viewMode === 'story'
                    ? 'popover_dialog_interactive'
                    : undefined
                }
              >
                <div className="w-80 p-4">
                  <h3 className="text-lg font-semibold mb-2">
                    Positioning Test
                  </h3>
                  <p className="mb-4">
                    This popover is positioned at{' '}
                    <strong>
                      {position.horizontal}-{position.vertical}
                    </strong>
                    . The content is wide enough to potentially cause viewport
                    cutoff issues.
                  </p>
                  <div className="space-y-2">
                    <Checkbox>Test option 1</Checkbox>
                    <Checkbox>Test option 2 with longer text</Checkbox>
                    <Checkbox>
                      Test option 3 with even more text content
                    </Checkbox>
                  </div>
                  <div className="mt-4 text-xs text-gray-500">
                    Placement: {placement} | ShouldFlip:{' '}
                    {shouldFlip ? 'true' : 'false'}
                  </div>
                </div>
              </PopoverDialog>
            </Popover>
          </PopoverTrigger>
        </div>
      </div>
    )
  },
  play: async ({
    args,
    canvasElement
  }: {
    args: PopoverProps
    canvasElement: HTMLElement
  }) => {
    const canvas = within(canvasElement)
    const withinBody = within(document.body)

    // Test initial center position
    let popoverDialog = withinBody.queryByTestId('popover_dialog_interactive')
    expect(popoverDialog).toBeNull()

    // Find and click the main popover trigger (not the position control buttons)
    const popoverButton = canvas.getByText(
      /Open popover \(center-center, end\)/
    )
    popoverButton.click()

    // Wait for the popover to appear
    await waitFor(() => {
      popoverDialog = withinBody.queryByTestId('popover_dialog_interactive')
      expect(
        popoverDialog,
        'Popover shows after clicking trigger'
      ).not.toBeNull()
    })

    // Check positioning
    if (popoverDialog) {
      const rect = popoverDialog.getBoundingClientRect()
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight

      console.log(
        `Popover position - Left: ${rect.left}px, Top: ${rect.top}px, Right: ${rect.right}px, Bottom: ${rect.bottom}px`
      )
      console.log(
        `Viewport - Width: ${viewportWidth}px, Height: ${viewportHeight}px`
      )

      // Check for any cutoffs
      if (rect.right > viewportWidth) {
        console.warn(
          `Horizontal cutoff detected! Right edge extends ${rect.right - viewportWidth}px beyond viewport`
        )
      }
      if (rect.bottom > viewportHeight) {
        console.warn(
          `Vertical cutoff detected! Bottom edge extends ${rect.bottom - viewportHeight}px beyond viewport`
        )
      }
      if (rect.left < 0) {
        console.warn(
          `Left cutoff detected! Left edge is ${Math.abs(rect.left)}px beyond viewport`
        )
      }
      if (rect.top < 0) {
        console.warn(
          `Top cutoff detected! Top edge is ${Math.abs(rect.top)}px beyond viewport`
        )
      }
    }

    // Close the popover
    popoverButton.click()

    // Wait for it to close
    await waitFor(() => {
      popoverDialog = withinBody.queryByTestId('popover_dialog_interactive')
      expect(popoverDialog).toBeNull()
    })
  }
}

export const InteractivePositioningWithGridList: StoryObj<typeof Popover> = {
  args: {
    placement: 'end',
    shouldFlip: true
  },
  render: (args, context) => {
    const [position, setPosition] = React.useState<{
      horizontal: 'start' | 'center' | 'end'
      vertical: 'start' | 'center' | 'end'
    }>({ horizontal: 'center', vertical: 'center' })

    const [placement, setPlacement] = React.useState<
      'top' | 'bottom' | 'start' | 'end'
    >('end')
    const [shouldFlip, setShouldFlip] = React.useState(true)

    const getJustifyClass = () => {
      switch (position.horizontal) {
        case 'start':
          return 'justify-start'
        case 'center':
          return 'justify-center'
        case 'end':
          return 'justify-end'
        default:
          return 'justify-center'
      }
    }

    const getItemsClass = () => {
      switch (position.vertical) {
        case 'start':
          return 'items-start'
        case 'center':
          return 'items-center'
        case 'end':
          return 'items-end'
        default:
          return 'items-center'
      }
    }

    const gridListItems = [
      {
        id: '1',
        name: 'Create New Document',
        description: 'Start with a blank document'
      },
      {
        id: '2',
        name: 'Import from Template',
        description: 'Use a pre-made template'
      },
      {
        id: '3',
        name: 'Open Recent File',
        description: 'Continue working on recent files'
      },
      {
        id: '4',
        name: 'Upload from Device',
        description: 'Import files from your computer'
      },
      {
        id: '5',
        name: 'Collaborate Online',
        description: 'Work together with team members'
      },
      {
        id: '6',
        name: 'Export to PDF',
        description: 'Save your work as a PDF document'
      },
      {
        id: '7',
        name: 'Share via Link',
        description: 'Generate a shareable link'
      },
      {
        id: '8',
        name: 'Archive Project',
        description: 'Move to archived projects'
      }
    ]

    return (
      <div className="h-screen flex flex-col">
        {/* Position Controls */}
        <div className="p-4 bg-gray-100 border-b space-y-3">
          <h3 className="font-semibold">
            GridList Popover - Position & Placement
          </h3>
          <div className="flex gap-6 flex-wrap">
            <div className="space-y-2">
              <span className="text-sm font-medium">
                Trigger Position - Horizontal:
              </span>
              <div className="flex gap-2">
                {(['start', 'center', 'end'] as const).map(pos => (
                  <Button
                    key={pos}
                    size="sm"
                    variant={
                      position.horizontal === pos ? 'default' : 'outline'
                    }
                    onClick={() =>
                      setPosition(prev => ({ ...prev, horizontal: pos }))
                    }
                  >
                    {pos}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium">
                Trigger Position - Vertical:
              </span>
              <div className="flex gap-2">
                {(['start', 'center', 'end'] as const).map(pos => (
                  <Button
                    key={pos}
                    size="sm"
                    variant={position.vertical === pos ? 'default' : 'outline'}
                    onClick={() =>
                      setPosition(prev => ({ ...prev, vertical: pos }))
                    }
                  >
                    {pos}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium">Popover Placement:</span>
              <div className="flex gap-2">
                {(['top', 'bottom', 'start', 'end'] as const).map(place => (
                  <Button
                    key={place}
                    size="sm"
                    variant={placement === place ? 'default' : 'outline'}
                    onClick={() => setPlacement(place)}
                  >
                    {place}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-sm font-medium">Should Flip:</span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={shouldFlip ? 'default' : 'outline'}
                  onClick={() => setShouldFlip(true)}
                >
                  true
                </Button>
                <Button
                  size="sm"
                  variant={!shouldFlip ? 'default' : 'outline'}
                  onClick={() => setShouldFlip(false)}
                >
                  false
                </Button>
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-600">
            Position: {position.horizontal}-{position.vertical} | Placement:{' '}
            {placement} | ShouldFlip: {shouldFlip ? 'true' : 'false'}
          </p>
        </div>

        {/* Popover Container */}
        <div className={`flex-1 flex ${getJustifyClass()} ${getItemsClass()}`}>
          <PopoverTrigger>
            <Button variant="ghost" size="icon" iconBefore={<MenuIcon />}>
              {position.horizontal}-{position.vertical}, {placement}
            </Button>
            <Popover
              placement={placement}
              shouldFlip={shouldFlip}
              className="flex flex-col overflow-hidden"
            >
              <PopoverDialog
                className="flex-1 flex flex-col gap-4 overflow-hidden"
                data-testid={
                  context.viewMode === 'story'
                    ? 'popover_dialog_gridlist'
                    : undefined
                }
              >
                <GridList
                  items={gridListItems}
                  selectionMode="single"
                  onSelectionChange={keys => {
                    const selected = Array.from(keys)[0]
                    if (selected) {
                      console.log(
                        'Selected action:',
                        gridListItems.find(item => item.id === selected)?.name
                      )
                    }
                  }}
                >
                  {item => (
                    <GridListItem key={item.id} id={item.id}>
                      <div className="flex flex-col gap-1">
                        <span className="font-medium text-sm">{item.name}</span>
                        <span className="text-xs text-gray-600">
                          {item.description}
                        </span>
                      </div>
                    </GridListItem>
                  )}
                </GridList>
              </PopoverDialog>
            </Popover>
          </PopoverTrigger>
        </div>
      </div>
    )
  },
  play: async ({
    args,
    canvasElement
  }: {
    args: PopoverProps
    canvasElement: HTMLElement
  }) => {
    const canvas = within(canvasElement)
    const withinBody = within(document.body)

    // Test initial center position
    let popoverDialog = withinBody.queryByTestId('popover_dialog_gridlist')
    expect(popoverDialog).toBeNull()

    // Find and click the main popover trigger (not the position control buttons)
    const popoverButton = canvas.getByRole('button', {
      name: /center-center, end/
    })
    popoverButton.click()

    // Wait for the popover to appear
    await waitFor(() => {
      popoverDialog = withinBody.queryByTestId('popover_dialog_gridlist')
      expect(
        popoverDialog,
        'Popover shows after clicking trigger'
      ).not.toBeNull()
    })

    // Close the popover
    popoverButton.click()

    // Wait for it to close
    await waitFor(() => {
      popoverDialog = withinBody.queryByTestId('popover_dialog_gridlist')
      expect(popoverDialog).toBeNull()
    })
  }
}
