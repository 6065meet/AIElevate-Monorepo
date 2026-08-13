import { ChevronRight, Shield, TrendingUp } from 'lucide-react'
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
import { ActionItemsEmptyState } from './ActionItemsEmptyState'
import { handleViewClaims } from './EmailDigestReportRoute.handlers'
import { ReportLink } from './ReportLink'

const TRANS_BASE = 'routes.emailDigestReport.actionItems' as const
const Selectors = TestSelectors.webapp.ActionItemsWidgetSelectors

/**
 * "Action Items" widget for the EmailDigestReportRoute.
 * Renders the top 5 new denial claims sorted by potential revenue.
 * Data is loaded at the route level before this component mounts.
 */
export const ActionItemsWidget = observer(function ActionItemsWidget() {
  const { emailDigestStore, rootStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const hasData = emailDigestStore.topNewDenialClaims.length > 0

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
            emailDigestStore.hasActionItemsData && (
              <ReportLink
                testId={Selectors.viewClaimsLink}
                href={emailDigestStore.topNewDenialClaimsUrl}
              >
                {t(`${TRANS_BASE}.viewClaims`)}
              </ReportLink>
            )}
        </div>

        {/* Inner card: white bg, border, drop shadow */}
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
          {/* Card header: error-extra-light tint, Shield icon, title + subtitle */}
          <div className="flex items-center gap-3 bg-tag-red px-6 py-4">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[var(--tokens-chart-red-fill-bottom)]">
              <Shield
                aria-hidden="true"
                className="h-5 w-5 text-tag-red-foreground"
              />
            </div>
            <div>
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
                {emailDigestStore.actionItemsSubtitle}
              </Paragraph>
            </div>
          </div>

          {/* Table or empty state */}
          {!emailDigestStore.hasActionItemsData ? (
            <ActionItemsEmptyState />
          ) : (
            <div className="px-6 py-4">
              <Table
                className="table-auto text-sm"
                containerProps={{ className: 'overflow-visible' }}
              >
                <TableHeader>
                  <Row>
                    <Column className="h-auto px-0 pb-2 pl-2 font-medium text-gray-500">
                      {t(`${TRANS_BASE}.table.potentialRevenue`)}
                    </Column>
                    <Column className="h-auto px-0 pb-2 font-medium text-gray-500">
                      {t(`${TRANS_BASE}.table.claimId`)}
                    </Column>
                    <Column className="h-auto px-0 pb-2 font-medium text-gray-500">
                      {t(`${TRANS_BASE}.table.denialCodes`)}
                    </Column>
                    {!emailDigestStore.isPrintMode && (
                      <Column className="h-auto w-8 px-0 pb-2 pr-2" />
                    )}
                  </Row>
                </TableHeader>
                <TableBody className="[&_tr:last-child]:border-t [&_tr:last-child]:border-gray-200">
                  {emailDigestStore.topNewDenialClaims.map(claim => (
                    <Row
                      key={claim.claimId}
                      testId={Selectors.claimRow}
                      testIdKey={String(claim.claimId)}
                      className="relative border-t border-gray-200 hover:bg-gray-50"
                    >
                      <Cell className="py-3 pr-4 pl-2">
                        <DisplayValue
                          value={claim.potentialRevenueFormatted}
                          render={formatted => (
                            <span
                              data-testid={Selectors.potentialRevenue}
                              data-testid-key={String(claim.claimId)}
                              className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800"
                            >
                              <TrendingUp
                                aria-hidden="true"
                                className="h-4 w-4"
                              />
                              {formatted}
                            </span>
                          )}
                        />
                      </Cell>
                      <Cell
                        testId={Selectors.claimId}
                        testIdKey={String(claim.claimId)}
                        className="py-3 pr-4 pl-0 text-gray-800"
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
                        className="py-3 pl-0 pr-4"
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
      </div>
    </Loader>
  )
})
