import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import { BarChart } from '@/src/components/ui/Charts/BarChart'
import { DashboardWidgetCard } from '@/src/components/ui/Dashboard/DashboardWidgetCard'
import { DashboardWidgetContent } from '@/src/components/ui/Dashboard/DashboardWidgetContent'
import { useStores } from '@/src/hooks/useStores'
import type { TopPayersWidgetStore } from '@/src/stores/DashboardStore/TopPayersWidgetStore'

/**
 * Top payers widget component for dashboard
 */
export const TopPayersWidget = observer(
  ({
    widgetStore,
    testId,
    children,
    isPrinting = false
  }: {
    widgetStore: TopPayersWidgetStore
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
      <BarChart
        data={widgetStore.chartData}
        countData={widgetStore.countData}
        testIdKey={`${testId}-chart`}
        className=""
        useSingleColor={isPrinting}
        isPrinting={isPrinting}
        orientation="horizontal"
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
