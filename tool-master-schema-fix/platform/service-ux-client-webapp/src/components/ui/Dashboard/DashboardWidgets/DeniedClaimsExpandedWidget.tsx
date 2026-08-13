import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { DeniedClaimsExpandedChart } from '@/src/components/ui/Charts/DeniedClaimsExpandedChart'
import { DashboardWidgetCard } from '@/src/components/ui/Dashboard/DashboardWidgetCard'
import { DashboardWidgetContent } from '@/src/components/ui/Dashboard/DashboardWidgetContent'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { DeniedClaimsExpandedWidgetStore } from '@/src/stores/DashboardStore/DeniedClaimsExpandedWidgetStore'
import { onWidgetDependenciesChanged } from './DeniedClaimsExpandedWidget.handlers'
import { DeniedClaimsPerPayerTable } from './DeniedClaimsPerPayerTable'

/**
 * Denied claims expanded widget component for the dashboard and PDF print view.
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
    const { dashboardStore, organizationsStore } = useStores()
    const hasInitialLoadRef = useRef(false)

    useEffect(() => {
      onWidgetDependenciesChanged(widgetStore, hasInitialLoadRef)()
    }, [
      dashboardStore.dateRangeForStorage?.start,
      dashboardStore.dateRangeForStorage?.end,
      organizationsStore.ids?.join(','),
      widgetStore
    ])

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
        labelToKeyMap={widgetStore.labelToKeyMap}
        colorMap={widgetStore.payerColorMap}
        testIdKey={`${testIdKey}-chart`}
        isPrinting={isPrinting}
        isLoading={widgetStore.isLoading}
      />
    )

    const childrenContent = children && (
      <div className="flex flex-wrap gap-2">{children}</div>
    )

    // The store exposes `error` as unknown; narrow it to the Error the card expects
    const widgetError =
      widgetStore.error instanceof Error
        ? widgetStore.error
        : widgetStore.error
          ? new Error(String(widgetStore.error))
          : null

    const widgetContent = isPrinting ? (
      <DashboardWidgetContent mode="print">
        {chartContent}
        <DeniedClaimsPerPayerTable widgetStore={widgetStore} />
        {childrenContent}
      </DashboardWidgetContent>
    ) : (
      <DashboardWidgetContent mode="dashboard">
        {chartContent}
        {childrenContent}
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
        error={widgetError}
        testIdKey={testIdKey}
        className="relative"
        mode={isPrinting ? 'print' : 'dashboard'}
      >
        {widgetContent}
      </DashboardWidgetCard>
    )
  }
)
