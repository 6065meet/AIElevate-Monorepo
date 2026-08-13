import { ChevronRight, Shield, TrendingUp } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BasicTag,
  Cell,
  Column,
  DisplayValue,
  Eyebrow,
  Heading,
  Paragraph,
  Row,
  Table,
  TableBody,
  TableHeader
} from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import { useStores } from '@/src/hooks/useStores'
import { ActionItemsEmptyState } from './ActionItemsEmptyState'
import { ClaimRowLink } from './ClaimRowLink'
import { DenialCodesWithOverflow } from './DenialCodesWithOverflow'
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
          <Eyebrow
            testId={Selectors.title}
            className="[font-size:var(--font-size-xs)] font-bold [color:var(--tokens-base-text)]"
          >
            {t(`${TRANS_BASE}.title`)}
          </Eyebrow>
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
          <div className="email-digest-report-card-header flex items-center gap-3 bg-tag-red px-6 py-4">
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
                className="font-bold"
                testIdKey={Selectors.cardTitleKey}
              >
                {t(`${TRANS_BASE}.cardTitle`)}
              </Heading>
              <Paragraph
                data-testid={Selectors.subtitle}
                tone="subtle"
                variant="sub-text"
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
                      className="relative border-t border-gray-200 hover:bg-gray-50 print:break-inside-avoid"
                    >
                      <Cell className="py-3 pr-4 pl-2">
                        <DisplayValue
                          value={claim.potentialRevenueFormatted}
                          render={formatted => (
                            <BasicTag
                              testId={Selectors.potentialRevenue}
                              testIdKey={String(claim.claimId)}
                              variant="success"
                              size="micro"
                              shape="pill"
                              isInteractive={false}
                              leading={
                                <TrendingUp
                                  aria-hidden="true"
                                  className="h-4 w-4"
                                />
                              }
                            >
                              {formatted}
                            </BasicTag>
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
                          <ClaimRowLink
                            claimId={claim.claimId}
                            claimUrl={emailDigestStore.getClaimUrl(
                              claim.claimId
                            )}
                            testId={Selectors.claimLink}
                            testIdKey={String(claim.claimId)}
                          />
                        )}
                      </Cell>
                      <Cell
                        testId={Selectors.denialCodes}
                        testIdKey={String(claim.claimId)}
                        className="py-3 pl-0 pr-4"
                      >
                        <DenialCodesWithOverflow
                          visibleDenialCodes={emailDigestStore.getTopNewDenialClaimVisibleDenialCodes(
                            claim.claimId
                          )}
                          overflowDenialCodes={emailDigestStore.getTopNewDenialClaimOverflowDenialCodes(
                            claim.claimId
                          )}
                          testIdKey={Selectors.denialCodesOverflowKey}
                        />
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
