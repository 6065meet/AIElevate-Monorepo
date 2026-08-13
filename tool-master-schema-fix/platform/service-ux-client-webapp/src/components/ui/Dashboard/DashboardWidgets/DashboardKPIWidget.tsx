import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Divider } from '@/service-design-system'
import { useEnvironment, useStores } from '@/src/hooks/useStores'
import { cn } from '@/src/libs/utils'
import type { DashboardKPIWidgetStore } from '@/src/stores/DashboardStore'
import { WidgetChart } from '../../Charts/WidgetChart'
import { DashboardFactoid } from '../DashboardFactoid'
import { DashboardWidgetCard } from '../DashboardWidgetCard'
import { DashboardKPIPrintPayerBreakdown } from './DashboardKPIPrintPayerBreakdown'
import { WidgetDebugTooltip } from './WidgetDebugTooltip'

export const DashboardKPIWidget = observer(
  ({
    widgetStore,
    testIdKey,
    children,
    isPrinting = false
  }: {
    widgetStore: DashboardKPIWidgetStore
    testIdKey: string
    children?: ReactNode
    isPrinting?: boolean
  }) => {
    const environment = useEnvironment()
    const { dashboardStore, organizationsStore } = useStores()
    const hasInitialLoadRef = useRef(false)

    // Track changes to date range, organization filters, and comparison range
    // and reload widget data when they change
    useEffect(() => {
      // use debounced load after initial load
      hasInitialLoadRef.current
        ? widgetStore.debouncedLoad()
        : widgetStore.load()
      if (!hasInitialLoadRef.current) hasInitialLoadRef.current = true
    }, [
      dashboardStore.dateRangeForStorage?.start,
      dashboardStore.dateRangeForStorage?.end,
      dashboardStore.comparisonRange?.start,
      dashboardStore.comparisonRange?.end,
      organizationsStore.ids?.join(','), // Convert array to string for dependency tracking
      widgetStore
    ])

    const DEBUG_WIDGET_LOADING = environment.config.DASHBOARD_DEV_TOOLS
    const debugInfo = DEBUG_WIDGET_LOADING ? (
      <WidgetDebugTooltip widgetStore={widgetStore} />
    ) : (
      ''
    )
    const darkGreenText = 'text-token-accents-teal-text-strong'
    const factClassName = isPrinting ? darkGreenText : undefined
    const factSuffixClassName = factClassName
    const unitNamespace = isPrinting
      ? widgetStore.options.printFactTranslationNamespace
      : widgetStore.options.factTranslationNamespace
    const mainFactoid = (
      <DashboardFactoid
        fact={widgetStore.getFact(unitNamespace)}
        factTooltip={isPrinting ? undefined : widgetStore.getFactTooltip()}
        factSuffix={isPrinting ? widgetStore.getFactSuffix() : undefined}
        factClassName={factClassName}
        factSuffixClassName={factSuffixClassName}
        details={widgetStore.getDetails()}
        detailsClassName={
          isPrinting ? `${darkGreenText} w-[192px] self-center` : undefined
        }
        isDetailHighlighted={widgetStore.isDetailHighlighted}
        variant={isPrinting ? 'stacked' : 'inline'}
        isLoading={widgetStore.isLoading}
        mode={isPrinting ? 'print' : 'dashboard'}
        className={cn(
          isPrinting &&
            'border-0 bg-token-accents-teal-bg-50 shadow-none rounded-[0.5rem] py-[2.5rem] px-[1.5rem] min-w-[23.25rem]'
        )}
        textAlign={isPrinting ? 'center' : undefined}
        data-testid={
          TestSelectors.webapp.DashboardKPIWidgetSelectors.mainFactoid
        }
        testIdKey={testIdKey}
      />
    )
    const childrenWrapper = children ? (
      <div className="flex flex-wrap gap-2">{children}</div>
    ) : undefined

    const printDetails = isPrinting ? (
      <DashboardKPIPrintPayerBreakdown widgetStore={widgetStore} />
    ) : null
    const widgetContent = isPrinting ? (
      <div
        className="flex flex-col gap-4"
        data-testid={
          TestSelectors.webapp.DashboardKPIWidgetSelectors.printLayout
        }
        data-testid-key={testIdKey}
      >
        <WidgetChart widgetStore={widgetStore} isPrinting={isPrinting} />
        <Divider />
        <div className="flex flex-col gap-6">
          <div className="flex gap-6">
            <div className="flex flex-col gap-4">
              <div>{mainFactoid}</div>
            </div>
            {printDetails}
          </div>
          {childrenWrapper}
        </div>
      </div>
    ) : (
      <div
        className="flex flex-col gap-4"
        data-testid={
          TestSelectors.webapp.DashboardKPIWidgetSelectors.dashboardLayout
        }
        data-testid-key={testIdKey}
      >
        {mainFactoid}
        <WidgetChart widgetStore={widgetStore} isPrinting={isPrinting} />
        {childrenWrapper}
      </div>
    )
    const title = widgetStore.getTitle()
    const description = widgetStore.getDescription()
    return (
      <DashboardWidgetCard
        title={title}
        tip={isPrinting ? undefined : description}
        subtitle={
          isPrinting ? description : widgetStore.getDateRangeForDisplay()
        }
        isLoading={widgetStore.isLoading}
        testIdKey={testIdKey}
        className="relative"
        mode={isPrinting ? 'print' : 'dashboard'}
      >
        {DEBUG_WIDGET_LOADING && debugInfo}
        {widgetContent}
      </DashboardWidgetCard>
    )
  }
)
