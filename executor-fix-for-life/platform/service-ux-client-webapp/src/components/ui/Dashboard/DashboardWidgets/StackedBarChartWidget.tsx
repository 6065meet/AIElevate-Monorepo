import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import { StackedBarChart } from '@/src/components/ui/Charts/StackedBarChart'
import { DashboardWidgetCard } from '@/src/components/ui/Dashboard/DashboardWidgetCard'
import { DashboardWidgetContent } from '@/src/components/ui/Dashboard/DashboardWidgetContent'
import { useStores } from '@/src/hooks/useStores'
import type { StackedBarChartWidgetStore } from '@/src/stores/DashboardStore/StackedBarChartWidgetStore'

/**
 * Stacked bar chart widget component for dashboard
 */
export const StackedBarChartWidget = observer(
  ({
    widgetStore,
    testId,
    children,
    isPrinting = false
  }: {
    widgetStore: StackedBarChartWidgetStore
    testId: string
    children?: ReactNode
    isPrinting?: boolean
  }) => {
    const { dashboardStore, organizationFilterStore } = useStores()
    const hasInitialLoadRef = useRef(false)

    // Memoize the organization IDs string to prevent unnecessary re-renders
    const organizationIds = useMemo(
      () => organizationFilterStore.ids?.join(',') ?? '',
      [organizationFilterStore.ids]
    )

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

    const title = widgetStore.getTitle()
    const description = widgetStore.getDescription()

    const chartContent = (
      <StackedBarChart
        data={widgetStore.chartData}
        countData={widgetStore.countData}
        top5DenialCodes={widgetStore.top5DenialCodes}
        top5Payers={widgetStore.top5Payers}
        testIdKey={`${testId}-chart`}
        className=""
        enableClickNavigation={!isPrinting}
        isPrinting={isPrinting}
        isLoading={widgetStore.isLoading}
      />
    )

    const childrenWrapper = children ? (
      <div className="flex flex-wrap gap-2">{children}</div>
    ) : undefined

    const widgetContent = isPrinting ? (
      <DashboardWidgetContent mode="print">
        {chartContent}
        {childrenWrapper}
      </DashboardWidgetContent>
    ) : (
      <DashboardWidgetContent mode="dashboard">
        {chartContent}
        {childrenWrapper}
      </DashboardWidgetContent>
    )

    return (
      <DashboardWidgetCard
        title={title}
        tip={isPrinting ? undefined : description}
        subtitle={
          isPrinting ? description : widgetStore.getDateRangeForDisplay()
        }
        isLoading={widgetStore.isLoading}
        testIdKey={testId}
        className="relative"
        mode={isPrinting ? 'print' : 'dashboard'}
      >
        {widgetContent}
      </DashboardWidgetCard>
    )
  }
)
