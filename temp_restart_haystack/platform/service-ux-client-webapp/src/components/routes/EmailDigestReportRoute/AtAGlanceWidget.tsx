import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { DisplayValue, Heading } from '@/service-design-system'
import { Chart } from '@/src/components/ui/Charts/Chart'
import { ChartConfiguration } from '@/src/components/ui/Charts/ChartConfiguration'
import { Loader } from '@/src/components/ui/Loader'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { AtAGlanceEmptyState } from './AtAGlanceEmptyState'
import { handleViewDashboard } from './EmailDigestReportRoute.handlers'
import { ReportLink } from './ReportLink'
import { TrendBadge } from './TrendBadge'

const TRANS_BASE = 'routes.emailDigestReport.atAGlance' as const
const Selectors = TestSelectors.webapp.AtAGlanceWidgetSelectors

const chartConfig = new ChartConfiguration({
  type: 'area',
  legendLayout: 'hidden',
  showYAxis: false,
  showXAxis: true,
  xAxisMaxTicks: 6,
  isBoxed: false,
  isAnimationActive: true,
  noDataBehavior: 'empty-chart',
  chartClassName: 'max-h-[12rem]',
  // --border resolves to near-white on this standalone white-background page,
  // so we override with an explicit gray to keep grid lines visible.
  gridStroke: '#e5e7eb'
})

/**
 * "Last Period at a Glance" widget for the EmailDigestReportRoute.
 * Renders: revenue area chart, claims resolved, and average denials per day.
 * Data is loaded at the route level (EmailDigestReportRoute) before this component mounts.
 */
export const AtAGlanceWidget = observer(function AtAGlanceWidget() {
  const { emailDigestStore, rootStore } = useStores()
  const { t } = rootStore.i18nHelpers

  const details = emailDigestStore.reportDetails
  const hasData = details?.hasLastPeriodData ?? false

  return (
    <Loader stores={emailDigestStore.reportDetailsLoader}>
      <div data-testid={Selectors.container} className="space-y-6">
        {/* Section title row — always visible, even in empty state */}
        <div className="flex items-center justify-between">
          <Heading
            level={3}
            variant="h5"
            className="font-bold text-gray-900"
            testIdKey={Selectors.titleKey}
          >
            {emailDigestStore.reportPeriodAtAGlanceTitle}
          </Heading>
          {!emailDigestStore.isPrintMode &&
            emailDigestStore.hasAtAGlanceData && (
              <ReportLink
                testId={Selectors.goToDashboardLink}
                href={ROUTES.DASHBOARD}
                onClick={handleViewDashboard}
              >
                {t(`${TRANS_BASE}.goToDashboard`)}
              </ReportLink>
            )}
        </div>

        {!emailDigestStore.hasAtAGlanceData ? (
          <AtAGlanceEmptyState />
        ) : (
          <>
            {/* Revenue recovered + chart */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t(`${TRANS_BASE}.revenueRecovered`)}
              </p>

              <div className="mt-1 flex items-center gap-3">
                <Heading
                  level={2}
                  variant="h1"
                  testIdKey={Selectors.revenueRecoveredKey}
                  className="text-gray-900"
                >
                  <DisplayValue
                    value={details?.revenueRecovered}
                    render={v => t('common.unitsShort.currency', { count: v })}
                  />
                </Heading>

                <DisplayValue
                  value={
                    details?.revenueRecoveredTrendValue != null &&
                    details?.revenueRecoveredTrendPercent != null
                      ? details
                      : null
                  }
                  render={d => (
                    <TrendBadge
                      value={d.revenueRecoveredTrendValue ?? 0}
                      percent={d.revenueRecoveredTrendPercent ?? 0}
                      unit="currency"
                      testIdKey={Selectors.revenueTrendKey}
                    />
                  )}
                />
              </div>

              {/* Area chart */}
              <div data-testid={Selectors.chart} className="mt-4">
                <DisplayValue
                  value={details?.lastPeriodChartEntity ?? null}
                  render={chartEntity => (
                    <Chart
                      chart={chartEntity}
                      config={chartConfig}
                      isLoading={emailDigestStore.reportDetailsLoader.isLoading}
                    />
                  )}
                />
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-2 gap-6 border-t border-gray-200 pt-6">
              {/* Claims resolved */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  {t(`${TRANS_BASE}.claimsResolved`)}
                </p>
                <Heading
                  level={3}
                  variant="h1"
                  testIdKey={Selectors.claimsResolvedKey}
                  className="mt-1 text-gray-900"
                >
                  <DisplayValue
                    value={details?.claimsResolved}
                    render={v => t('common.unitsFull.count', { count: v })}
                  />
                </Heading>
                <div className="mt-1">
                  <DisplayValue
                    value={
                      details?.claimsResolvedTrendValue != null &&
                      details?.claimsResolvedTrendPercent != null
                        ? details
                        : null
                    }
                    render={d => (
                      <TrendBadge
                        value={d.claimsResolvedTrendValue ?? 0}
                        percent={d.claimsResolvedTrendPercent ?? 0}
                        unit="count"
                        testIdKey={Selectors.claimsResolvedTrendKey}
                      />
                    )}
                  />
                </div>
              </div>

              {/* Average denials per day */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  {t(`${TRANS_BASE}.averageDenialsPerDay`)}
                </p>
                <Heading
                  level={3}
                  variant="h1"
                  testIdKey={Selectors.averageDenialsKey}
                  className="mt-1 text-gray-900"
                >
                  <DisplayValue
                    value={details?.averageDenialsPerDay}
                    render={v => t('common.unitsFull.count', { count: v })}
                  />
                </Heading>
                <div className="mt-1">
                  <DisplayValue
                    value={
                      details?.averageDenialsPerDayTrendValue != null &&
                      details?.averageDenialsPerDayTrendPercent != null
                        ? details
                        : null
                    }
                    render={d => (
                      <TrendBadge
                        value={d.averageDenialsPerDayTrendValue ?? 0}
                        percent={d.averageDenialsPerDayTrendPercent ?? 0}
                        unit="count"
                        testIdKey={Selectors.averageDenialsTrendKey}
                      />
                    )}
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </Loader>
  )
})
