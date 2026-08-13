import {
  type TabPanelProps as DesignSystemTabPanelProps,
  type TabsProps as DesignSystemTabsProps,
  TabPanel,
  Tabs
} from '@/service-design-system'

interface PageTabsProps
  extends Omit<DesignSystemTabsProps, 'fill' | 'allowShrink' | 'paddingY'> {}

export function PageTabs(props: PageTabsProps) {
  return <Tabs fill allowShrink paddingY="sm" {...props} />
}

type StaticPageTabPanelProps = Omit<
  Exclude<DesignSystemTabPanelProps, { scrollable: true }>,
  'fill' | 'allowShrink' | 'scrollAreaBleed'
>

type ScrollablePageTabPanelProps = Omit<
  Extract<DesignSystemTabPanelProps, { scrollable: true }>,
  'fill' | 'allowShrink' | 'scrollAreaBleed'
>

type PageTabPanelProps = StaticPageTabPanelProps | ScrollablePageTabPanelProps

export function PageTabPanel(props: PageTabPanelProps) {
  if (props.scrollable) {
    const { scrollable: _scrollable, ...scrollableProps } = props

    return (
      <TabPanel
        fill
        allowShrink
        scrollable
        scrollAreaBleed="sm"
        {...scrollableProps}
      />
    )
  }

  return <TabPanel fill allowShrink scrollable={false} {...props} />
}
