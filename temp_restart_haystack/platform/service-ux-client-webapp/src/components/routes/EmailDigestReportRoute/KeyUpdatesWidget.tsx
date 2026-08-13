import { ChevronRight, Trophy } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Cell,
  Column,
  DisplayValue,
  Heading,
  Paragraph,
  Row,
  Table,
  TableBody,
  TableHeader
} from '@/service-design-system'
import DenialCode from '@/src/components/routes/ClaimFlowRoute/DenialCode'
import { Loader } from '@/src/components/ui/Loader'
import { useStores } from '@/src/hooks/useStores'
import { handleViewClaims } from './EmailDigestReportRoute.handlers'
import { PolicyChangesWidget } from './PolicyChangesWidget'
import { ReportLink } from './ReportLink'
import { TopClaimsResolvedEmptyState } from './TopClaimsResolvedEmptyState'
import { TopDenialInsightsWidget } from './TopDenialInsightsWidget'

const TRANS_BASE = 'routes.emailDigestReport.keyUpdates' as const
const Selectors = TestSelectors.webapp.KeyUpdatesWidgetSelectors

/**
 * "Key Updates" widget for the EmailDigestReportRoute.
 * Renders the top 3 high-value claims resolved in the period with total recovered amount.
 * Data is loaded at the route level before this component mounts.
 */
export const KeyUpdatesWidget = observer(function KeyUpdatesWidget() {
  const { emailDigestStore, rootStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const hasData =
    emailDigestStore.topClaimsResolved.length > 0 ||
    emailDigestStore.totalRecoveredAmountFormatted != null

  return (
    <Loader stores={emailDigestStore.reportDetailsLoader}>
      {/* Negative horizontal margin bleeds the gray band to the report edge, matching the content section's px-8 */}
      <div
        data-testid={Selectors.container}
        className="-mx-8 bg-gray-100 px-8 py-6"
      >
        {/* Widget header row */}
        <div className="mb-4 flex items-center justify-between">
          <p
            data-testid={Selectors.title}
            className="text-sm font-bold uppercase tracking-wide text-gray-900"
          >
            {t(`${TRANS_BASE}.title`)}
          </p>
          {!emailDigestStore.isPrintMode &&
            emailDigestStore.hasTopClaimsResolvedData && (
              <ReportLink
                testId={Selectors.viewClaimsLink}
                href={emailDigestStore.topClaimsResolvedUrl}
              >
                {t(`${TRANS_BASE}.viewClaims`)}
              </ReportLink>
            )}
        </div>

        {/* Inner card: white bg, border, drop shadow */}
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
          {/* Card header: green tint, Trophy icon, title + subtitle, total recovered badge */}
          <div className="flex items-center gap-3 bg-green-50 px-6 py-4">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-green-100">
              <Trophy aria-hidden="true" className="h-5 w-5 text-green-700" />
            </div>
            <div className="flex-1">
              <Heading
                level={3}
                variant="h6"
                className="font-bold text-gray-900"
                testIdKey={Selectors.cardTitleKey}
              >
                {t(`${TRANS_BASE}.cardTitle`)}
              </Heading>
              <Paragraph
                data-testid={Selectors.subtitle}
                className="text-gray-500"
              >
                {emailDigestStore.keyUpdatesSubtitle}
              </Paragraph>
            </div>
            <DisplayValue
              value={
                emailDigestStore.hasTopClaimsResolvedData
                  ? emailDigestStore.totalRecoveredAmountFormatted
                  : null
              }
              fallback={null}
              render={formatted => (
                <div className="text-right">
                  <p
                    data-testid={Selectors.totalRecovered}
                    className="text-xl font-bold text-green-700"
                  >
                    {formatted}
                  </p>
                  <p
                    data-testid={Selectors.totalRecoveredLabel}
                    className="text-xs font-semibold uppercase tracking-wide text-gray-500"
                  >
                    {t(`${TRANS_BASE}.recovered`)}
                  </p>
                </div>
              )}
            />
          </div>

          {/* Table or empty state */}
          {!emailDigestStore.hasTopClaimsResolvedData ? (
            <TopClaimsResolvedEmptyState />
          ) : (
            <div className="px-6 py-4">
              <Table
                className="table-auto text-sm"
                containerProps={{ className: 'overflow-visible' }}
              >
                <TableHeader>
                  <Row>
                    <Column className="h-auto px-0 pb-2 pl-2 font-medium text-gray-500">
                      {t(`${TRANS_BASE}.table.claimId`)}
                    </Column>
                    <Column className="h-auto px-0 pb-2 font-medium text-gray-500">
                      {t(`${TRANS_BASE}.table.denialCodes`)}
                    </Column>
                    <Column className="h-auto px-0 pb-2 pr-2 font-medium text-gray-500">
                      {t(`${TRANS_BASE}.table.revenue`)}
                    </Column>
                    {!emailDigestStore.isPrintMode && (
                      <Column className="h-auto w-8 px-0 pb-2 pr-2" />
                    )}
                  </Row>
                </TableHeader>
                <TableBody className="[&_tr:last-child]:border-t [&_tr:last-child]:border-gray-200">
                  {emailDigestStore.topClaimsResolved.map(claim => (
                    <Row
                      key={claim.claimId}
                      testId={Selectors.claimRow}
                      testIdKey={String(claim.claimId)}
                      className="relative border-t border-gray-200 hover:bg-gray-50"
                    >
                      <Cell
                        testId={Selectors.claimId}
                        testIdKey={String(claim.claimId)}
                        className="py-3 pr-4 pl-2 text-gray-800"
                      >
                        {emailDigestStore.isPrintMode ? (
                          claim.claimId
                        ) : (
                          // Stretch link: covers the entire row via position:absolute inset-0,
                          // enabling right-click, keyboard focus (Enter/Space), and assistive-technology navigation
                          <a
                            data-testid={Selectors.claimLink}
                            data-testid-key={String(claim.claimId)}
                            href={emailDigestStore.getClaimUrl(claim.claimId)}
                            onClick={handleViewClaims(
                              emailDigestStore.getClaimUrl(claim.claimId)
                            )}
                            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
                          >
                            {claim.claimId}
                          </a>
                        )}
                      </Cell>
                      <Cell
                        testId={Selectors.denialCodes}
                        testIdKey={String(claim.claimId)}
                        className="py-3 pr-4 pl-0"
                      >
                        <div className="flex flex-wrap gap-1">
                          {claim.consolidatedDenialCodes.map(
                            ({ code, count }) => (
                              <DenialCode
                                key={code}
                                value={code}
                                count={count}
                                size="xs"
                              />
                            )
                          )}
                        </div>
                      </Cell>
                      <Cell
                        testId={Selectors.revenue}
                        testIdKey={String(claim.claimId)}
                        className="py-3 pl-0 pr-4 font-semibold text-green-700"
                      >
                        {claim.revenueFormatted}
                      </Cell>
                      {!emailDigestStore.isPrintMode && (
                        <Cell
                          testId={Selectors.chevron}
                          testIdKey={String(claim.claimId)}
                          className="w-8 py-3 pl-0 pr-2"
                        >
                          <ChevronRight
                            aria-hidden="true"
                            className="h-5 w-5"
                          />
                        </Cell>
                      )}
                    </Row>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        {/* Top Denial Insights sub-widget */}
        <div className="mt-4">
          <TopDenialInsightsWidget />
        </div>

        {/* Policy Changes sub-widget */}
        <div className="mt-4">
          <PolicyChangesWidget />
        </div>
      </div>
    </Loader>
  )
})
