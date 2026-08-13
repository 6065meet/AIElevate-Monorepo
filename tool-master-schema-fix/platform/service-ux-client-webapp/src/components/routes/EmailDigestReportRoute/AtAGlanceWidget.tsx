import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  DisplayValue,
  Eyebrow,
  Heading,
  MetricValue,
  TrendBadge
} from '@/service-design-system'
import { Chart } from '@/src/components/ui/Charts/Chart'
import { ChartConfiguration } from '@/src/components/ui/Charts/ChartConfiguration'
import { Loader } from '@/src/components/ui/Loader'
import { useStores } from '@/src/hooks/useStores'
import { dateValueDateToISODateString } from '@/src/libs/helpers/dates'
import { DashboardStore } from '@/src/stores/DashboardStore'
import { AtAGlanceEmptyState } from './AtAGlanceEmptyState'
import { handleViewDashboard } from './EmailDigestReportRoute.handlers'
import { ReportLink } from './ReportLink'
import { TrendBadgeLabel } from './TrendBadgeLabel'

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
  // so we override with the chart gridline token to keep grid lines visible.
  gridStroke: 'var(--tokens-chart-surface-gridline)',
  yAxisUnit: 'currency'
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

  const startDate = emailDigestStore.reportStartDate
  const endDate = emailDigestStore.reportEndDate
  const dashboardUrl = DashboardStore.buildStateUrl(
    emailDigestStore.reportOrganizationIds,
    startDate ? dateValueDateToISODateString(startDate) : null,
    endDate ? dateValueDateToISODateString(endDate) : null
  )

  return (
    <Loader stores={emailDigestStore.reportDetailsLoader}>
      <div data-testid={Selectors.container} className="space-y-6">
        {/* Section title row — always visible, even in empty state */}
        <div className="flex items-center justify-between print:break-after-avoid">
          <Heading
            level={3}
            variant="h5"
            className="font-bold"
            testIdKey={Selectors.titleKey}
          >
            {emailDigestStore.reportPeriodAtAGlanceTitle}
          </Heading>
          {!emailDigestStore.isPrintMode &&
            emailDigestStore.hasAtAGlanceData && (
              <ReportLink
                testId={Selectors.goToDashboardLink}
                href={dashboardUrl}
                onClick={handleViewDashboard(dashboardUrl)}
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
            <div className="print:break-inside-avoid">
              <Eyebrow>{t(`${TRANS_BASE}.revenueRecovered`)}</Eyebrow>

              <div className="mt-1 flex items-center gap-3">
                <MetricValue
                  size="d2"
                  testIdKey={Selectors.revenueRecoveredKey}
                >
                  <DisplayValue
                    value={details?.revenueRecovered}
                    render={v => t('common.unitsShort.currency', { count: v })}
                  />
                </MetricValue>

                <DisplayValue
                  value={
                    details?.revenueRecoveredTrendValue != null &&
                    details?.revenueRecoveredTrendPercent != null
                      ? details
                      : null
                  }
                  render={d => {
                    const value = d.revenueRecoveredTrendValue ?? 0
                    return (
                      <TrendBadge
                        direction={value >= 0 ? 'positive' : 'negative'}
                        testId={Selectors.trendBadge}
                        testIdKey={Selectors.revenueTrendKey}
                      >
                        <TrendBadgeLabel
                          value={value}
                          percent={d.revenueRecoveredTrendPercent ?? 0}
                          unit="currency"
                        />
                      </TrendBadge>
                    )
                  }}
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
            <div className="grid grid-cols-2 gap-6 border-t border-gray-200 pt-6 print:break-inside-avoid">
              {/* Claims resolved */}
              <div>
                <Eyebrow>{t(`${TRANS_BASE}.claimsResolved`)}</Eyebrow>
                <MetricValue
                  size="d3"
                  testIdKey={Selectors.claimsResolvedKey}
                  className="mt-1 block"
                >
                  <DisplayValue
                    value={details?.claimsResolved}
                    render={v => t('common.unitsFull.count', { count: v })}
                  />
                </MetricValue>
                <div className="mt-1">
                  <DisplayValue
                    value={
                      details?.claimsResolvedTrendValue != null &&
                      details?.claimsResolvedTrendPercent != null
                        ? details
                        : null
                    }
                    render={d => {
                      const value = d.claimsResolvedTrendValue ?? 0
                      return (
                        <TrendBadge
                          direction={value >= 0 ? 'positive' : 'negative'}
                          testId={Selectors.trendBadge}
                          testIdKey={Selectors.claimsResolvedTrendKey}
                        >
                          <TrendBadgeLabel
                            value={value}
                            percent={d.claimsResolvedTrendPercent ?? 0}
                            unit="count"
                          />
                        </TrendBadge>
                      )
                    }}
                  />
                </div>
              </div>

              {/* Average denials per day */}
              <div>
                <Eyebrow>{t(`${TRANS_BASE}.averageDenialsPerDay`)}</Eyebrow>
                <MetricValue
                  size="d3"
                  testIdKey={Selectors.averageDenialsKey}
                  className="mt-1 block"
                >
                  <DisplayValue
                    value={details?.averageDenialsPerDay}
                    render={v => t('common.unitsFull.count', { count: v })}
                  />
                </MetricValue>
                <div className="mt-1">
                  <DisplayValue
                    value={
                      details?.averageDenialsPerDayTrendValue != null &&
                      details?.averageDenialsPerDayTrendPercent != null
                        ? details
                        : null
                    }
                    render={d => {
                      const value = d.averageDenialsPerDayTrendValue ?? 0
                      return (
                        <TrendBadge
                          direction={value >= 0 ? 'positive' : 'negative'}
                          testId={Selectors.trendBadge}
                          testIdKey={Selectors.averageDenialsTrendKey}
                        >
                          <TrendBadgeLabel
                            value={value}
                            percent={d.averageDenialsPerDayTrendPercent ?? 0}
                            unit="count"
                          />
                        </TrendBadge>
                      )
                    }}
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
