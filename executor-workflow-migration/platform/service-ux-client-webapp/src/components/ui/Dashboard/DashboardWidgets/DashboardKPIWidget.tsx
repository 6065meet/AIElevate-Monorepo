import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { useEnvironment, useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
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
    testId,
    children,
    isPrinting = false
  }: {
    widgetStore: DashboardKPIWidgetStore
    testId: string
    children?: ReactNode
    isPrinting?: boolean
  }) => {
    const { i18n } = useTypedI18n()
    const environment = useEnvironment()
    const { dashboardStore, organizationFilterStore, rootStore } = useStores()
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
      organizationFilterStore.ids?.join(','), // Convert array to string for dependency tracking
      widgetStore
    ])

    const DEBUG_WIDGET_LOADING = environment.config.DASHBOARD_DEV_TOOLS
    const debugInfo = DEBUG_WIDGET_LOADING ? (
      <WidgetDebugTooltip widgetStore={widgetStore} />
    ) : (
      ''
    )
    const darkGreenText = 'text-[#104A3B]'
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
            'border-0 bg-[#E7F5F3] shadow-none rounded-[0.5rem] py-[2.5rem] px-[1.5rem] min-w-[23.25rem]'
        )}
        textAlign={isPrinting ? 'center' : undefined}
        data-testid="dashboard-kpi-widget-main-factoid"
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
        data-testid="dashboard-kpi-widget-main-print-layout"
      >
        <WidgetChart widgetStore={widgetStore} isPrinting={isPrinting} />
        <hr className="w-full h-[0.0625rem] border-0 bg-[#F5F5F5]" />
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
        data-testid="dashboard-kpi-widget-main-dashboard-layout"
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
        testId={testId}
        className="relative"
        mode={isPrinting ? 'print' : 'dashboard'}
      >
        {DEBUG_WIDGET_LOADING && debugInfo}
        {widgetContent}
      </DashboardWidgetCard>
    )
  }
)
