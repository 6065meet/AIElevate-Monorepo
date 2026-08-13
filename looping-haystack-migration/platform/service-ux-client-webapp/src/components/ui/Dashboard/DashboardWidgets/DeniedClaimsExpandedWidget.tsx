import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import { DeniedClaimsExpandedChart } from '@/src/components/ui/Charts/DeniedClaimsExpandedChart'
import { DashboardWidgetCard } from '@/src/components/ui/Dashboard/DashboardWidgetCard'
import { DashboardWidgetContent } from '@/src/components/ui/Dashboard/DashboardWidgetContent'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { DeniedClaimsExpandedWidgetStore } from '@/src/stores/DashboardStore/DeniedClaimsExpandedWidgetStore'
import { DeniedClaimsPerPayerTable } from './DeniedClaimsPerPayerTable'

/**
 * Denied claims expanded widget component for dashboard
 */
export const DeniedClaimsExpandedWidget = observer(
  ({
    widgetStore,
    testIdKey,
    children,
    isPrinting = false
  }: {
    widgetStore: DeniedClaimsExpandedWidgetStore
    testIdKey: string
    children?: ReactNode
    isPrinting?: boolean
  }) => {
    const { t } = useTypedI18n()
    const { dashboardStore, organizationFilterStore } = useStores()
    const hasInitialLoadRef = useRef(false)

    const organizationIds = useMemo(
      () => organizationFilterStore.ids?.join(',') ?? '',
      [organizationFilterStore.ids]
    )

    useEffect(() => {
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
      ? t('routes.dashboard.widget.denied_claims_expanded.printTitle')
      : widgetStore.getTitle()
    const description = isPrinting
      ? t('routes.dashboard.widget.denied_claims_expanded.printDescription')
      : widgetStore.getDescription()

    const chartContent = (
      <DeniedClaimsExpandedChart
        data={widgetStore.chartData}
        countData={widgetStore.countData}
        testIdKey={`${testIdKey}-chart`}
        isPrinting={isPrinting}
        isLoading={widgetStore.isLoading}
        top5Payers={dashboardStore.top5Payers}
      />
    )

    const childrenWrapper = children ? (
      <div className="flex flex-wrap gap-2">{children}</div>
    ) : undefined

    const printTable = isPrinting ? (
      <DeniedClaimsPerPayerTable widgetStore={widgetStore} />
    ) : null

    const widgetContent = isPrinting ? (
      <DashboardWidgetContent mode="print">
        {chartContent}
        {printTable}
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
        error={widgetStore.error as Error | null}
        testIdKey={testIdKey}
        className="relative"
        mode={isPrinting ? 'print' : 'dashboard'}
      >
        {widgetContent}
      </DashboardWidgetCard>
    )
  }
)
