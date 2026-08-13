import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Divider } from '@/service-design-system'
import { BarChart } from '@/src/components/ui/Charts/BarChart'
import { DashboardFactoid } from '@/src/components/ui/Dashboard/DashboardFactoid'
import { DashboardWidgetCard } from '@/src/components/ui/Dashboard/DashboardWidgetCard'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import type { BarChartWidgetStore } from '@/src/stores/DashboardStore/BarChartWidgetStore'
import { DenialCodesTable } from './DenialCodesTable'

/**
 * Bar chart widget component for dashboard
 */
export const BarChartWidget = observer(
  ({
    widgetStore,
    testIdKey,
    children,
    isPrinting = false
  }: {
    widgetStore: BarChartWidgetStore
    testIdKey: string
    children?: ReactNode
    isPrinting?: boolean
  }) => {
    const { dashboardStore, organizationsStore } = useStores()
    const { t, tUnsafe } = useTypedI18n()
    const hasInitialLoadRef = useRef(false)

    // Memoize the organization IDs string to prevent unnecessary re-renders
    const organizationIds = useMemo(
      () => organizationsStore.ids?.join(',') ?? '',
      [organizationsStore.ids]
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
    const actualCount = widgetStore.chartData?.length ?? 0

    // Get the word representation of the count (e.g., "twelve" for 12)
    // Only calculate countWord when there is data (actualCount > 0)
    const countForWord = (
      actualCount >= 1 && actualCount <= 12 ? actualCount : 12
    ) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12
    const countWord =
      actualCount > 0 ? t(`common.numberWords.${countForWord}`) : ''

    const title = isPrinting
      ? actualCount === 0
        ? t('routes.dashboard.widget.denial_codes.printTitleNoData')
        : t('routes.dashboard.widget.denial_codes.printTitle', {
            count: actualCount
          })
      : widgetStore.getTitle()
    const description = isPrinting
      ? actualCount === 0
        ? t('routes.dashboard.widget.denial_codes.printDescriptionNoData')
        : t('routes.dashboard.widget.denial_codes.printDescription', {
            countWord
          })
      : widgetStore.getDescription()

    const chartContent = (
      <BarChart
        data={widgetStore.chartData}
        countData={widgetStore.countData}
        testIdKey={testIdKey}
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

    const darkGreenText = 'text-token-accents-teal-text-strong'
    const printMetric = isPrinting ? (
      <div
        className={cn(
          'flex items-center justify-center gap-8 border-0 bg-token-accents-teal-bg-50 shadow-none rounded-[0.5rem] py-[2.5rem] px-[1.5rem] min-w-[23.25rem]'
        )}
        data-testid={TestSelectors.webapp.BarChartWidgetSelectors.printMetric}
        data-testid-key={testIdKey}
      >
        <DashboardFactoid
          fact={widgetStore.getTotalAmountFormattedCompact()}
          factTooltip={undefined}
          factSuffix={t('routes.dashboard.widget.denial_codes.printFactSuffix')}
          factClassName={darkGreenText}
          factSuffixClassName={darkGreenText}
          isDetailHighlighted={false}
          variant="stacked"
          isLoading={widgetStore.isLoading}
          mode="print"
          textAlign="center"
          testIdKey={
            TestSelectors.pages.DashboardRouteSelectors.widgets.denialCodes
              .totalAmount
          }
        />
        <Divider
          orientation="vertical"
          className="h-48 bg-token-accents-teal-border"
        />
        <DashboardFactoid
          fact={widgetStore.getTotalCountFormattedCompact()}
          factTooltip={undefined}
          factSuffix={t(
            'routes.dashboard.widget.denial_codes.printDeniedClaimsLabel'
          )}
          factClassName={darkGreenText}
          factSuffixClassName={darkGreenText}
          isDetailHighlighted={false}
          variant="stacked"
          isLoading={widgetStore.isLoading}
          mode="print"
          textAlign="center"
          testIdKey={
            TestSelectors.pages.DashboardRouteSelectors.widgets.denialCodes
              .totalCount
          }
        />
      </div>
    ) : null

    const printTable = isPrinting ? (
      <DenialCodesTable widgetStore={widgetStore} />
    ) : null

    const widgetContent = isPrinting ? (
      <div
        className="flex flex-col gap-2"
        data-testid={TestSelectors.webapp.BarChartWidgetSelectors.printLayout}
        data-testid-key={testIdKey}
      >
        {chartContent}
        <div className="flex gap-6">
          <div className="flex flex-col gap-4">
            <div>{printMetric}</div>
          </div>
          <div className="flex-1">{printTable}</div>
        </div>
        {childrenWrapper}
      </div>
    ) : (
      <div
        className="flex flex-col gap-4"
        data-testid={
          TestSelectors.webapp.BarChartWidgetSelectors.dashboardLayout
        }
        data-testid-key={testIdKey}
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
        testIdKey={testIdKey}
        className="relative"
        mode={isPrinting ? 'print' : 'dashboard'}
      >
        {widgetContent}
      </DashboardWidgetCard>
    )
  }
)
