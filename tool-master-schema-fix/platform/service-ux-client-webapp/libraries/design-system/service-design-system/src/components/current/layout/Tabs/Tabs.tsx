import { cva, type VariantProps } from 'class-variance-authority'
import { createContext, useContext } from 'react'
import {
  Tab as JollyTab,
  TabList as JollyTabList,
  TabPanel as JollyTabPanel,
  Tabs as JollyTabs
} from '@/service-design-system/components/ui/tabs'
import { cn } from '@/service-design-system/lib/utils'
import { TabsSelectors } from '@/service-design-system/selectors/components/Tabs'

interface TabsToolsContextValue {
  tools: React.ReactNode
}

const TabsToolsContext = createContext<TabsToolsContextValue>({
  tools: null
})

const tabListVariants = cva([], {
  variants: {
    variant: {
      default: '',
      'content-toggle': 'w-fit bg-[#E4E4E4] dark:bg-[#3A3A3A]',
      underlined:
        'bg-transparent justify-start gap-2 border-b border-b-[var(--tokens-base-border)] h-12 rounded-none px-0'
    }
  },
  defaultVariants: {
    variant: 'default'
  }
})
const tabVariants = cva([], {
  variants: {
    variant: {
      default: '',
      'content-toggle': 'text-[var(--text-body)] font-medium',
      underlined:
        // Unselected tabs use base/text-50, selected base/text (per Figma;
        // both pass AA on our surfaces) — color + underline mark selection.
        'text-[var(--tokens-base-text-50)] data-[selected]:text-[var(--tokens-base-text)] border-b-[3px] border-transparent data-[selected]:bg-transparent data-[selected]:shadow-none data-[selected]:border-[var(--tokens-base-text)] rounded-none data-[focus-visible]:rounded-md py-3 px-4 translate-y-[1px]'
    }
  },
  defaultVariants: {
    variant: 'default'
  }
})
type TabsPaddingY = 'none' | 'sm'

const TABS_PADDING_Y_CLASS_BY_SIZE: Record<TabsPaddingY, string> = {
  none: '',
  sm: 'py-2'
}

type TabPanelScrollAreaBleed = 'none' | 'sm'

const TAB_PANEL_SCROLL_AREA_BLEED_CLASS_BY_SIZE: Record<
  TabPanelScrollAreaBleed,
  string
> = {
  none: '',
  sm: 'p-1 -m-1'
}

type TabPanelChildren = React.ComponentPropsWithoutRef<
  typeof JollyTabPanel
>['children']
export interface TabProps
  extends React.ComponentPropsWithoutRef<typeof JollyTab>,
    VariantProps<typeof tabVariants> {
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}
export const Tab = ({
  className,
  variant,
  testId,
  testIdKey,
  ...props
}: TabProps) => {
  return (
    <JollyTab
      data-aaa={cn(
        tabVariants({
          variant
        }),
        className
      )}
      className={cn(
        tabVariants({
          variant
        }),
        className
      )}
      data-testid={testId ?? TabsSelectors.tab}
      data-testid-key={testIdKey}
      {...props}
    />
  )
}
Tab.displayName = 'Tab'
export interface TabListProps
  extends React.ComponentPropsWithoutRef<typeof JollyTabList>,
    VariantProps<typeof tabListVariants> {
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}
export const TabList = ({
  className,
  variant,
  testId,
  testIdKey,
  ...props
}: TabListProps) => {
  const { tools } = useContext(TabsToolsContext)

  const tabList = (
    <JollyTabList
      className={cn(
        tabListVariants({
          variant
        }),
        className
      )}
      data-testid={testId ?? TabsSelectors.list}
      data-testid-key={testIdKey}
      {...props}
    />
  )

  if (tools === null || tools === undefined) {
    return tabList
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {tabList}

      <div className="ml-auto flex shrink-0 items-center">{tools}</div>
    </div>
  )
}
TabList.displayName = 'TabList'

interface TabPanelLayoutProps {
  fill?: boolean
  allowShrink?: boolean
}

interface StaticTabPanelProps
  extends Omit<
      React.ComponentPropsWithoutRef<typeof JollyTabPanel>,
      'children'
    >,
    TabPanelLayoutProps {
  children?: TabPanelChildren
  scrollable?: false
  scrollAreaBleed?: never
  scrollAreaStyle?: never
}

interface ScrollableTabPanelProps
  extends Omit<
      React.ComponentPropsWithoutRef<typeof JollyTabPanel>,
      'children'
    >,
    TabPanelLayoutProps {
  children?: React.ReactNode
  scrollable: true
  scrollAreaBleed?: TabPanelScrollAreaBleed
  scrollAreaStyle?: React.CSSProperties
}

export type TabPanelProps = StaticTabPanelProps | ScrollableTabPanelProps

function getTabPanelClassName({
  className,
  fill,
  allowShrink,
  scrollable
}: {
  className?: React.ComponentPropsWithoutRef<typeof JollyTabPanel>['className']
  fill: boolean
  allowShrink: boolean
  scrollable: boolean
}) {
  return cn(
    fill && 'flex-1',
    allowShrink && 'min-h-0',
    scrollable && 'flex flex-col',
    className
  )
}

export const TabPanel = (props: TabPanelProps) => {
  if (props.scrollable) {
    const {
      children,
      className,
      fill = false,
      allowShrink = false,
      scrollAreaBleed = 'none',
      scrollAreaStyle,
      scrollable: _scrollable,
      ...panelProps
    } = props

    return (
      <JollyTabPanel
        className={getTabPanelClassName({
          className,
          fill,
          allowShrink,
          scrollable: true
        })}
        {...panelProps}
      >
        <div
          className={cn(
            'flex-1 min-h-0 screen:overflow-auto',
            TAB_PANEL_SCROLL_AREA_BLEED_CLASS_BY_SIZE[scrollAreaBleed]
          )}
          style={scrollAreaStyle}
        >
          {children}
        </div>
      </JollyTabPanel>
    )
  }

  const {
    className,
    fill = false,
    allowShrink = false,
    scrollable: _scrollable,
    ...panelProps
  } = props

  return (
    <JollyTabPanel
      className={getTabPanelClassName({
        className,
        fill,
        allowShrink,
        scrollable: false
      })}
      {...panelProps}
    />
  )
}
TabPanel.displayName = 'TabPanel'
export interface TabsProps
  extends React.ComponentPropsWithoutRef<typeof JollyTabs> {
  tools?: React.ReactNode
  fill?: boolean
  allowShrink?: boolean
  paddingY?: TabsPaddingY
}
export const Tabs = ({
  tools = null,
  className,
  fill = false,
  allowShrink = false,
  paddingY = 'none',
  ...props
}: TabsProps) => (
  <TabsToolsContext.Provider value={{ tools }}>
    <JollyTabs
      className={cn(
        fill && 'flex-1',
        allowShrink && 'min-h-0',
        TABS_PADDING_Y_CLASS_BY_SIZE[paddingY],
        className
      )}
      {...props}
    />
  </TabsToolsContext.Provider>
)
Tabs.displayName = 'Tabs'

export const TabVariant = {
  default: 'default',
  'content-toggle': 'content-toggle',
  underlined: 'underlined'
} as const
