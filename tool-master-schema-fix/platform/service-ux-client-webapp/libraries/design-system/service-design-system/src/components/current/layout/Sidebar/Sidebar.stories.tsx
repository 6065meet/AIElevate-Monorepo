import type { Meta, StoryObj } from '@storybook/react-vite'
import { Children, useState } from 'react'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, waitFor, within } from 'storybook/test'
import { Button } from '@/service-design-system/index'
import {
  Sidebar,
  SidebarBody,
  SidebarFooter,
  SidebarHeader,
  type SidebarProps,
  SidebarSubPanel
} from './Sidebar'

export default {
  //title: 'Design System/Sidebar',
  component: Sidebar,
  argTypes: {},
  parameters: {
    layout: 'fullscreen',
    actions: {
      argTypesRegex: '^on[A-Z].*'
    },
    docs: {
      description: {
        component:
          'A component that can be used to display content in a collapsible sidebar, with optional subpanels.'
      }
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof Sidebar>

/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */

export const Default: StoryObj<typeof Sidebar> = {
  args: {},
  render: args => {
    const [showSubPanel, setShowSubPanel] = useState(false)
    const toggleSubPanel = () => {
      setShowSubPanel(!showSubPanel)
    }
    return (
      <div className="h-screen w-screen">
        <Sidebar {...args}>
          <SidebarHeader title="Header">
            <p>Some header content...</p>
          </SidebarHeader>
          <SidebarBody title="Body">
            <p>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit. Praesent
              et vehicula metus. Sed vulputate vel risus eget vulputate. Aliquam
              facilisis sit amet ligula ut rutrum. Pellentesque pellentesque
              diam eu laoreet sodales. Donec condimentum dignissim est, eu
              tincidunt dui. Maecenas lectus libero, hendrerit eget dui quis,
              tincidunt lacinia risus. Morbi ipsum nulla, maximus ut elit ut,
              vehicula feugiat ipsum. Nullam pretium, metus non mollis mattis,
              eros lorem pharetra enim, rutrum porta metus elit vel libero.
            </p>
            <p>
              Sed id tincidunt sem. Sed eu lacus at diam ullamcorper iaculis.
              Morbi sit amet aliquet diam, eget consequat tortor. Proin quis
              tincidunt turpis. Ut rutrum urna a nisl convallis viverra. Sed eu
              lacinia dui. Donec vel aliquam neque. Vivamus dapibus lectus nec
              fringilla consectetur. Vestibulum ac erat aliquam, porta orci sit
              amet, facilisis nisl. Cras fermentum malesuada consequat.
              Pellentesque nec leo odio. Morbi et molestie arcu. Duis tempor
              tortor vitae ipsum imperdiet gravida. Integer ac laoreet tortor.
              Mauris vitae porttitor nisi. Vestibulum nec dolor eros.
            </p>
            <p>
              In hac habitasse platea dictumst. Nam metus sapien, fringilla et
              convallis eget, laoreet eu lectus. Curabitur quis mauris eget
              tortor ultricies pharetra tempor non eros. Maecenas feugiat
              tincidunt leo, ut condimentum libero bibendum et. Fusce metus mi,
              tincidunt quis augue in, rutrum condimentum mi. Aliquam ligula
              ante, congue non sagittis a, condimentum ac ante. Pellentesque sed
              libero vel augue sollicitudin porttitor non vitae dolor. Nulla eu
              tempus mauris. Praesent vitae dui sapien. Aliquam sit amet mattis
              mauris, non scelerisque elit. Pellentesque hendrerit ex vel
              pellentesque porttitor. Vivamus aliquam laoreet erat, id
              sollicitudin nisl tincidunt ac. Maecenas vitae tortor sem.
            </p>
            <p>
              Nullam id mauris sapien. Ut eget mauris at mi mollis molestie at
              ac ipsum. Ut mollis placerat justo, sit amet posuere sapien
              laoreet quis. Cras in erat sed nisi sollicitudin sollicitudin non
              at tortor. Pellentesque sed lobortis turpis. Maecenas id
              ullamcorper mi, sed convallis ex. Praesent congue metus id ex
              sagittis tincidunt. Donec id magna massa. Curabitur est nisi,
              cursus eget viverra venenatis, euismod ut ligula. Aliquam id mi
              sed purus tincidunt accumsan. Sed vitae arcu justo. Donec non
              vestibulum metus. Donec dictum nibh ac diam tincidunt posuere.
              Morbi in hendrerit diam. Proin convallis nunc vel nibh eleifend,
              at condimentum nulla dictum. Maecenas efficitur est eu auctor
              bibendum.
            </p>
            <p>
              Aenean eu velit gravida, sagittis lectus in, tincidunt lacus.
              Nulla ultricies fermentum quam, non vehicula elit convallis at.
              Phasellus et ligula a neque lobortis rutrum id sit amet libero.
              Sed vel ipsum nulla. Proin vehicula neque faucibus justo feugiat,
              semper aliquam lacus efficitur. Lorem ipsum dolor sit amet,
              consectetur adipiscing elit. Proin imperdiet venenatis lacus in
              lobortis. Sed sollicitudin, libero vitae efficitur placerat, elit
              nulla tempus dui, ut vehicula felis ante sagittis erat. Proin erat
              sapien, interdum ut augue lacinia, varius luctus eros. Suspendisse
              elementum vitae erat at finibus. Morbi a pulvinar erat, ut maximus
              lectus. Donec fringilla mi arcu, at semper lorem suscipit et.
              Maecenas vitae nulla porttitor, tincidunt nulla vitae, elementum
              urna. Nulla non orci vel ante aliquam consectetur ac ac sapien.
            </p>
          </SidebarBody>
          <SidebarFooter title="Footer content">
            <p>Some footer content</p>
          </SidebarFooter>
          {showSubPanel && (
            <SidebarSubPanel title="Sub panel">
              <p>Sub panel content goes here</p>
              <p>
                Aenean eu velit gravida, sagittis lectus in, tincidunt lacus.
                Nulla ultricies fermentum quam, non vehicula elit convallis at.
                Phasellus et ligula a neque lobortis rutrum id sit amet libero.
                Sed vel ipsum nulla. Proin vehicula neque faucibus justo
                feugiat, semper aliquam lacus efficitur. Lorem ipsum dolor sit
                amet, consectetur adipiscing elit. Proin imperdiet venenatis
                lacus in lobortis. Sed sollicitudin, libero vitae efficitur
                placerat, elit nulla tempus dui, ut vehicula felis ante sagittis
                erat. Proin erat sapien, interdum ut augue lacinia, varius
                luctus eros. Suspendisse elementum vitae erat at finibus. Morbi
                a pulvinar erat, ut maximus lectus. Donec fringilla mi arcu, at
                semper lorem suscipit et. Maecenas vitae nulla porttitor,
                tincidunt nulla vitae, elementum urna. Nulla non orci vel ante
                aliquam consectetur ac ac sapien.
              </p>
            </SidebarSubPanel>
          )}
        </Sidebar>

        <Button
          data-testid="toggleSubPanelButton"
          onPress={toggleSubPanel}
          className="absolute top-4 right-4"
          variant="default"
        >
          {showSubPanel ? 'Hide sub panel' : 'Show sub panel'}
        </Button>
      </div>
    )
  },
  play: async ({
    args,
    canvasElement
  }: {
    args: SidebarProps
    canvasElement: HTMLElement
  }) => {
    const canvas = within(canvasElement)
    // look for the aside element
    const sidebar = canvas.getByRole('complementary')
    expect(sidebar).toBeVisible()
    // check for the header
    const header = canvas.getByText('Header')
    expect(header).toBeVisible()
    // check for the body
    const body = canvas.getByText('Body')
    expect(body).toBeVisible()
    // check for the footer
    const footer = canvas.getByText('Footer content')
    expect(footer).toBeVisible()

    // check for the sub panel
    const subPanel = canvas.queryAllByText('Sub panel')
    expect(subPanel.length).toBe(0)

    //now click the button to show the sub panel
    const button = canvas.getByTestId('toggleSubPanelButton')
    button.click()
    await waitFor(() => {
      expect(canvas.getByText('Sub panel')).toBeVisible()
    })
    // check for the sub panel content
    const subPanelContent = canvas.getByText('Sub panel content goes here')
    expect(subPanelContent).toBeVisible()
  }
}

export const UnknownChildren: StoryObj<typeof Sidebar> = {
  args: {},
  render: args => {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <Sidebar {...args}>
          <SidebarHeader>Header</SidebarHeader>
          <SidebarBody>Body</SidebarBody>
          <SidebarFooter>Footer content</SidebarFooter>
          <SidebarSubPanel>Sub panel</SidebarSubPanel>
          <p>Some extra unknown child</p>
          <p>another unknown child element</p>
          <p>... these should go in the default slot, the Body</p>
        </Sidebar>
      </div>
    )
  },
  play: async ({
    args,
    canvasElement
  }: {
    args: SidebarProps
    canvasElement: HTMLElement
  }) => {
    const canvas = within(canvasElement)
    // look for the aside element
    const sidebar = canvas.getByRole('complementary')
    expect(sidebar).toBeVisible()
    // check for the header
    const header = canvas.getByText('Header')
    expect(header).toBeVisible()
    // check for the body
    const body = canvas.getByText('Body')
    expect(body).toBeVisible()
    // check for the footer
    const footer = canvas.getByText('Footer content')
    expect(footer).toBeVisible()
    // check for the sub panel
    const subPanel = canvas.getByText('Sub panel')
    expect(subPanel).toBeVisible()
    // check for the extra children
    const extraChildren = canvas.getByText('Some extra unknown child')
    expect(extraChildren).toBeVisible()
    const anotherChild = canvas.getByText('another unknown child element')
    expect(anotherChild).toBeVisible()
  }
}

export const MultipleSubNodes: StoryObj<typeof Sidebar> = {
  args: {},
  render: args => {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <Sidebar {...args}>
          <SidebarHeader>Header 1</SidebarHeader>
          <SidebarBody>Body 1</SidebarBody>
          <SidebarFooter>Footer 1</SidebarFooter>
          <SidebarBody>Body 2</SidebarBody>
          <SidebarSubPanel
            className="border-r border-sidebar-border"
            title="Sub panel 1"
          >
            <p>Sub panel 1 content goes here</p>
          </SidebarSubPanel>
          <SidebarFooter>Footer 2</SidebarFooter>
          <SidebarSubPanel title="Sub panel 2">
            <p>Sub panel 2 content goes here</p>
          </SidebarSubPanel>
          <SidebarHeader>Header 2</SidebarHeader>
        </Sidebar>
      </div>
    )
  },
  play: async ({
    args,
    canvasElement
  }: {
    args: SidebarProps
    canvasElement: HTMLElement
  }) => {
    const canvas = within(canvasElement)
    // look for the aside element
    const sidebar = canvas.getByRole('complementary')
    expect(sidebar).toBeVisible()
    // check for the headers
    const header1 = canvas.getByText('Header 1')
    expect(header1).toBeVisible()
    const header2 = canvas.getByText('Header 2')
    expect(header2).toBeVisible()
    // check for the bodies
    const body1 = canvas.getByText('Body 1')
    expect(body1).toBeVisible()
    const body2 = canvas.getByText('Body 2')
    expect(body2).toBeVisible()
    // check for the footers
    const footer1 = canvas.getByText('Footer 1')
    expect(footer1).toBeVisible()
    const footer2 = canvas.getByText('Footer 2')
    expect(footer2).toBeVisible()
    // check for the sub panels
    const subPanel1 = canvas.getByText('Sub panel 1')
    expect(subPanel1).toBeVisible()
    const subPanel2 = canvas.getByText('Sub panel 2')
    expect(subPanel2).toBeVisible()
  }
}

/**
 * Regression: the sidebar is a flex item in the page layout. Without
 * shrink-0, a sibling whose content can't shrink squeezes the sidebar below
 * its rail width and the aside's overflow-hidden clips it to a sliver.
 */
export const KeepsRailWidthWhenSqueezed: StoryObj<typeof Sidebar> = {
  args: { defaultRailView: true },
  render: args => {
    return (
      <div className="h-screen w-[300px] flex flex-row overflow-hidden">
        <Sidebar {...args}>
          <SidebarHeader>Header</SidebarHeader>
          <SidebarBody>Body</SidebarBody>
          <SidebarFooter>Footer</SidebarFooter>
        </Sidebar>
        {/* Greedy sibling that refuses to shrink, like a data table */}
        <div className="flex-1 min-w-[600px]">Wide content</div>
      </div>
    )
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)
    const sidebar = canvas.getByRole('complementary')
    expect(sidebar).toBeVisible()
    // rail = 52px (w-[3.25rem]); clipping below is the bug this story guards
    expect(sidebar.getBoundingClientRect().width).toBeGreaterThanOrEqual(52)
  }
}

/**
 * The rail toggle is the only thing that reports a rail-view change: consumers
 * persist it as the user's preference, so presentation-driven collapses (the
 * mobile breakpoint) must never fire it.
 */
export const ReportsRailViewChangeOnlyForUserToggles: StoryObj<typeof Sidebar> =
  {
    args: { onRailViewChange: fn() },
    render: args => {
      return (
        <div className="h-screen w-screen">
          <Sidebar {...args}>
            <SidebarHeader>Header</SidebarHeader>
            <SidebarBody>Body</SidebarBody>
            <SidebarFooter>Footer</SidebarFooter>
          </Sidebar>
        </div>
      )
    },
    play: async ({
      args,
      canvasElement
    }: {
      args: SidebarProps
      canvasElement: HTMLElement
    }) => {
      const canvas = within(canvasElement)
      // Mounting and rendering alone must not report a change
      expect(args.onRailViewChange).not.toHaveBeenCalled()

      const toggle = canvas.getByRole('button', { name: 'Collapse sidebar' })
      toggle.click()
      await waitFor(() => {
        expect(args.onRailViewChange).toHaveBeenCalledTimes(1)
        expect(args.onRailViewChange).toHaveBeenCalledWith(true)
      })

      // The width transition marks the sidebar as animating (slot sections
      // suppress overflow scrollbars while it runs), then settles.
      const sidebar = canvas.getByRole('complementary')
      expect(sidebar).toHaveAttribute('data-animating', 'true')
      await waitFor(() => {
        expect(sidebar).toHaveAttribute('data-animating', 'false')
      })
    }
  }
