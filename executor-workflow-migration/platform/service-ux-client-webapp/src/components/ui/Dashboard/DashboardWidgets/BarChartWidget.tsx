import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import { BarChart } from '@/src/components/ui/Charts/BarChart'
import { DashboardWidgetCard } from '@/src/components/ui/Dashboard/DashboardWidgetCard'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { BarChartWidgetStore } from '@/src/stores/DashboardStore/BarChartWidgetStore'
import { DenialCodesTable } from './DenialCodesTable'

/**
 * Bar chart widget component for dashboard
 */
export const BarChartWidget = observer(
  ({
    widgetStore,
    testId,
    children,
    isPrinting = false
  }: {
    widgetStore: BarChartWidgetStore
    testId: string
    children?: ReactNode
    isPrinting?: boolean
  }) => {
    const { dashboardStore, organizationFilterStore } = useStores()
    const { t } = useTypedI18n()
    const hasInitialLoadRef = useRef(false)

    // Memoize the organization IDs string to prevent unnecessary re-renders
    const organizationIds = useMemo(
      () => organizationFilterStore.ids?.join(',') ?? '',
      [organizationFilterStore.ids]
    )

    // Set topN based on printing mode
    useEffect(() => {
      widgetStore.setTopN(isPrinting ? 12 : 5)
    }, [isPrinting, widgetStore])

    // Track changes to date range and organization filters, and reload widget data when they change
    useEffect(() => {
      // use debounced load after initial load
      hasInitialLoadRef.current
        ? widgetStore.debouncedLoad()
        : widgetStore.load()
      if (!hasInitialLoadRef.current) hasInitialLoadRef.current = true
    }, [
      dashboardStore.dateRangeForStorage?.start,
      dashboardStore.dateRangeForStorage?.end,
      organizationIds,
      widgetStore
    ])

    // Use print-specific title and description when printing
    const title = isPrinting
      ? t('routes.dashboard.widget.denial_codes.printTitle')
      : widgetStore.getTitle()
    const description = isPrinting
      ? t('routes.dashboard.widget.denial_codes.printDescription')
      : widgetStore.getDescription()

    const chartContent = (
      <BarChart
        data={widgetStore.chartData}
        countData={widgetStore.countData}
        testId={`${testId}-chart`}
        className=""
        enableClickNavigation={!isPrinting}
        useSingleColor={isPrinting}
        isPrinting={isPrinting}
        isLoading={widgetStore.isLoading}
      />
    )

    const childrenWrapper = children ? (
      <div className="flex flex-wrap gap-2">{children}</div>
    ) : undefined

    const printTable = isPrinting ? (
      <DenialCodesTable widgetStore={widgetStore} />
    ) : null

    const widgetContent = isPrinting ? (
      <div
        className="flex flex-col gap-4"
        data-testid={`${testId}-print-layout`}
      >
        {chartContent}
        {printTable}
        {childrenWrapper}
      </div>
    ) : (
      <div
        className="flex flex-col gap-4"
        data-testid={`${testId}-dashboard-layout`}
      >
        {chartContent}
        {childrenWrapper}
      </div>
    )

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
        {widgetContent}
      </DashboardWidgetCard>
    )
  }
)
