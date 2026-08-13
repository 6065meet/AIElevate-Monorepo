import type { Meta, StoryObj } from '@storybook/react-vite'
import { Collection as AriaCollection } from 'react-aria-components'
import { withActions } from 'storybook/actions/decorator'
import { expect, within } from 'storybook/test'
import { TextField } from '@/service-design-system/index'
import {
  Tab,
  TabList,
  type TabListProps,
  TabPanel,
  type TabPanelProps,
  type TabProps,
  Tabs,
  type TabsProps
} from './Tabs'

const Collection = Object.assign(AriaCollection, {
  displayName: 'Collection'
})
interface TabStory {
  id: string
  label: string
  content: React.ReactNode
  tab?: TabProps
  panel?: TabPanelProps
}
const EXAMPLE_TABS: TabStory[] = [
  {
    id: 'FoR',
    label: 'Founding of Rome',
    content: 'Arma virumque cano, Troiae qui primus ab oris.'
  },
  {
    id: 'MaR',
    label: 'Monarchy and Republic',
    content: 'Senatus Populusque Romanus.'
  },
  {
    id: 'Emp',
    label: 'Empire',
    content: 'Alea jacta est.'
  }
]
const TAB_LIST: TabListProps = {
  'aria-label': 'History of Ancient Rome'
}
const render = (
  tabsProps: TabsProps,
  context: any,
  tabs: TabStory[] = EXAMPLE_TABS,
  tabListProps: TabListProps = TAB_LIST
) => {
  const showTestIds = context.viewMode === 'story'
  return (
    <Tabs {...tabsProps} data-testid={showTestIds ? 'tabs' : undefined}>
      <TabList
        {...tabListProps}
        data-testid={showTestIds ? 'tablist' : undefined}
      >
        {tabs.map(tab => (
          <Tab
            key={tab.id}
            id={tab.id}
            data-testid={showTestIds ? `${tab.id}-tab` : undefined}
            {...tab.tab}
          >
            {tab.label}
          </Tab>
        ))}
      </TabList>
      {tabs.map(tab => (
        <TabPanel
          key={tab.id}
          id={tab.id}
          data-testid={showTestIds ? `${tab.id}-panel` : undefined}
          {...tab.panel}
        >
          {tab.content}
        </TabPanel>
      ))}
    </Tabs>
  )
}
export default {
  //title: 'Design System/Tabs',
  component: Tabs,
  parameters: {
    docs: {
      description: {
        component:
          '`Tabs` organize content into multiple sections and allow users to navigate between them.    <br/><strong>Important</strong>: Some of the code examples make use of a `<Collection>` component, which is part of the package `react-aria-components` (an external dependency)    <br/><br/>For another example of how to use Collections to make dynamic tabs, <a href="https://www.jollyui.dev/docs/components/tabs#dynamic-items" target="_blank" rel="noopener noreferrer">see the JollyUI Documentation</a>'
      }
    }
  },
  argTypes: {
    orientation: {
      options: [undefined, 'horizontal', 'vertical'],
      control: 'inline-radio',
      description: 'Orientation of the tabs.'
    },
    isDisabled: {
      options: [undefined, true, false],
      control: 'inline-radio',
      description:
        'Disables all tabs. Individual tabs can also be disabled by passing the isDisabled prop to the Tab.'
    },
    disabledKeys: {
      options: [undefined, [1, 2], [0, 1, 2]],
      control: 'inline-radio',
      description:
        'Disables the tabs with the specified keys. Individual tabs can also be disabled by passing the isDisabled prop to the Tab.'
    },
    defaultSelectedKey: {
      control: 'text',
      description:
        'A default selected tab can be provided using the defaultSelectedKey prop, which should correspond to the id prop provided to each item. When Tabs is used with dynamic items as described below, the key of each item is derived from the data. '
    },
    selectedKey: {
      control: 'text',
      description:
        'Selection can be controlled using the selectedKey prop, paired with the onSelectionChange event. The id prop from the selected tab will be passed into the callback when the tab is selected, allowing you to update state accordingly.'
    },
    keyboardActivation: {
      options: [undefined, 'manual'],
      control: 'inline-radio',
      description:
        'By default, pressing the arrow keys while focus is on a Tab will switch selection to the adjacent Tab in that direction, updating the content displayed accordingly. If you would like to prevent selection change from happening automatically you can set the keyboardActivation prop to "manual". This will prevent tab selection from changing on arrow key press, requiring a subsequent Enter or Space key press to confirm tab selection.'
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof Tabs>

interface TabsPlayArgs {
  args: TabsProps
  canvasElement: HTMLElement
  tabs?: TabStory[]
}

const play = async ({ args, canvasElement, tabs }: TabsPlayArgs) => {
  const canvas = within(canvasElement)
  const tabsElement = canvas.getByTestId('tabs')
  expect(tabsElement).toBeVisible()
  const tabListElement = canvas.getByTestId('tablist')
  expect(tabListElement).toBeVisible()
  const tabElements = within(tabListElement).getAllByRole('tab')
  expect(tabElements).toHaveLength(tabs?.length || EXAMPLE_TABS.length)
  const tabPanels = canvas.getAllByRole('tabpanel')
  expect(tabPanels).toHaveLength(1)
  const selectedTab = tabElements.find(tab => {
    const isSelected = tab.getAttribute('aria-selected')
    return isSelected === 'true' || isSelected === 'true'
  })
  if (args.selectedKey) {
    expect(selectedTab).toBeVisible()
    expect(selectedTab?.getAttribute('data-testid')).toBe(
      `${args.selectedKey}-tab`
    )
  } else if (args.defaultSelectedKey) {
    expect(selectedTab).toBeVisible()
    expect(selectedTab?.getAttribute('data-testid')).toBe(
      `${args.defaultSelectedKey}-tab`
    )
  }
}
export const Basic: StoryObj<typeof Tabs> = {
  args: {},
  render: (args, context) => {
    return render(args, context)
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement })
  }
}

export const Vertical: StoryObj<typeof Tabs> = {
  args: {
    orientation: 'vertical'
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement })
  }
}
export const Disabled: StoryObj<typeof Tabs> = {
  args: {
    isDisabled: true
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement })
  }
}
const DISABLED_TABS = EXAMPLE_TABS.map((tab, index) => ({
  ...tab,
  tab: {
    ...tab.tab,
    isDisabled: index === 1
  }
}))
export const DisabledTab: StoryObj<typeof Tabs> = {
  args: {},
  render: (args, context) => {
    return render(args, context, DISABLED_TABS)
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement, tabs: DISABLED_TABS })
  }
}

export const DisabledKeys: StoryObj<typeof Tabs> = {
  args: {
    disabledKeys: [1, 2]
  },
  render: (args, context) => {
    interface SimpleTab {
      id: number
      title: string
    }
    const tabs: SimpleTab[] = [
      { id: 1, title: 'Mouse settings' },
      { id: 2, title: 'Keyboard settings' },
      { id: 3, title: 'Gamepad settings' }
    ]
    return (
      <Tabs
        {...args}
        data-testid={context.viewMode === 'story' ? 'tabs' : undefined}
      >
        <TabList
          aria-label="Input settings"
          items={tabs}
          data-testid={context.viewMode === 'story' ? 'tablist' : undefined}
        >
          {item => <Tab>{(item as SimpleTab).title}</Tab>}
        </TabList>
        <Collection items={tabs}>
          {item => <TabPanel>{(item as SimpleTab).title}</TabPanel>}
        </Collection>
      </Tabs>
    )
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const tabsElement = canvas.getByTestId('tabs')
    expect(tabsElement).toBeVisible()
    const tabListElement = canvas.getByTestId('tablist')
    expect(tabListElement).toBeVisible()
    const tabElements = within(tabListElement).getAllByRole('tab')
    expect(tabElements).toHaveLength(3)
    const disabledTabElements = tabElements.filter(tab => {
      const isDisabled = tab.getAttribute('aria-disabled')
      return isDisabled === 'true' || isDisabled === 'true'
    })
    expect(disabledTabElements).toHaveLength(2)
    const tabPanels = canvas.getAllByRole('tabpanel')
    expect(tabPanels).toHaveLength(1)
  }
}
export const DefaultSelectedKey: StoryObj<typeof Tabs> = {
  args: {
    defaultSelectedKey: EXAMPLE_TABS[1].id
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement })
  }
}
export const SelectedKey: StoryObj<typeof Tabs> = {
  args: {
    selectedKey: EXAMPLE_TABS[1].id,
    onSelectionChange: key => {
      console.log('Selected key:', key)
    }
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement })
  }
}
export const ManualKeyboardActivation: StoryObj<typeof Tabs> = {
  args: {
    keyboardActivation: 'manual'
  },
  render: (args, context) => {
    return render(args, context)
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement })
  }
}
const FOCUS_TABS = EXAMPLE_TABS.map((tab, index) => {
  const myTab = { ...tab }
  if (index === 0)
    myTab.content = (
      <div>
        <TextField label="Leave a note for Jane" />
      </div>
    )
  return myTab
})
const UNDERLINED_TABS = EXAMPLE_TABS.map((tab, _index) => {
  const myTab = { ...tab }
  if (!myTab.tab) myTab.tab = {}
  myTab.tab.variant = 'underlined'
  return myTab
})
export const Focus: StoryObj<typeof Tabs> = {
  args: {},
  render: (args, context) => {
    return render(args, context, FOCUS_TABS)
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement, tabs: FOCUS_TABS })
  }
}

export const UnderlinedVariant: StoryObj<typeof Tabs> = {
  args: {},
  render: (args, context) => {
    return render(args, context, UNDERLINED_TABS, {
      ...TAB_LIST,
      variant: 'underlined'
    })
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement })
  }
}

const CONTENT_TOGGLE_TABS = EXAMPLE_TABS.map(tab => {
  const myTab = { ...tab }
  if (!myTab.tab) myTab.tab = {}
  myTab.tab.variant = 'content-toggle'
  return myTab
})

export const ContentToggleVariant: StoryObj<typeof Tabs> = {
  args: {},
  render: (args, context) => {
    return render(args, context, CONTENT_TOGGLE_TABS, {
      ...TAB_LIST,
      variant: 'content-toggle'
    })
  },
  play: async ({ args, canvasElement }) => {
    return play({ args, canvasElement })
  }
}

export const ContentToggleWithTools: StoryObj<typeof Tabs> = {
  args: {},
  render: (args, context) => {
    return render(
      {
        ...args,
        tools: (
          <div
            className="inline-flex items-center gap-2"
            data-testid="tabs-tools"
          >
            <button
              className="h-8 rounded-md border px-3 text-sm"
              type="button"
            >
              Export
            </button>
          </div>
        )
      },
      context,
      CONTENT_TOGGLE_TABS,
      {
        ...TAB_LIST,
        variant: 'content-toggle'
      }
    )
  },
  play: async ({ args, canvasElement }) => {
    await play({ args, canvasElement })
    const canvas = within(canvasElement)
    expect(canvas.getByTestId('tabs-tools')).toBeVisible()
  }
}
