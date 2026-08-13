import { FileCheck } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  DisplayValue,
  Eyebrow,
  Heading,
  Paragraph
} from '@/service-design-system'
import DenialCode from '@/src/components/routes/ClaimFlowRoute/DenialCode'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { useStores } from '@/src/hooks/useStores'
import { ReportLink } from './ReportLink'
import { TopDenialInsightsEmptyState } from './TopDenialInsightsEmptyState'

const TRANS_BASE = 'routes.emailDigestReport.topDenialInsights' as const
const Selectors = TestSelectors.webapp.TopDenialInsightsWidgetSelectors

/**
 * "Top Denial Insights" sub-widget for the Key Updates section of the EmailDigestReportRoute.
 * Shows total denial count, the payer with most denied claims, and the denial code with most denials.
 * Data is loaded at the route level before this component mounts.
 */
export const TopDenialInsightsWidget = observer(
  function TopDenialInsightsWidget() {
    const { emailDigestStore, rootStore } = useStores()
    const { t, tPlural } = rootStore.i18nHelpers
    const hasData = emailDigestStore.topDenialInsightsTotalDenials != null

    return (
      <div
        data-testid={Selectors.container}
        className="email-digest-report-sub-widget overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm"
      >
        {/* Card header: purple tint, icon, title + subtitle, total denials badge */}
        <div className="email-digest-report-card-header flex items-center gap-3 bg-purple-50 px-6 py-4">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-purple-100">
            <FileCheck aria-hidden="true" className="h-5 w-5 text-purple-700" />
          </div>
          <div className="email-digest-report-card-header-copy flex-1">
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
              {emailDigestStore.topDenialInsightsSubtitle}
            </Paragraph>
          </div>
          <DisplayValue
            value={
              emailDigestStore.hasTopDenialInsightsData
                ? emailDigestStore.topDenialInsightsTotalDenials
                : null
            }
            fallback={null}
            render={total => (
              <div className="email-digest-report-card-header-metric">
                <p
                  data-testid={Selectors.totalDenials}
                  className="text-xl font-bold text-token-base-text"
                >
                  {t('common.unitsFull.count', { count: total })}
                </p>
                <Eyebrow testId={Selectors.totalDenialsLabel}>
                  {tPlural(`${TRANS_BASE}.denials`, { count: total })}
                </Eyebrow>
              </div>
            )}
          />
        </div>

        {/* Two panel cards: payer + code — or empty state */}
        {!emailDigestStore.hasTopDenialInsightsData ? (
          <TopDenialInsightsEmptyState />
        ) : (
          <div className="grid grid-cols-2 gap-4 px-6 py-4">
            {/* Payer card */}
            <div
              data-testid={Selectors.payerPanel}
              className="flex flex-col rounded-lg border border-gray-200 px-4 py-4 shadow-sm print:break-inside-avoid"
            >
              <Eyebrow testId={Selectors.payerPanelLabel} className="mb-3">
                {t(`${TRANS_BASE}.payerLabel`)}
              </Eyebrow>
              <DisplayValue
                value={emailDigestStore.topDenialInsightsPayerName}
                render={payerName => (
                  <>
                    <ContractPayerNameAndIcon
                      payerName={payerName}
                      className="text-sm font-bold text-token-base-text"
                    />
                    {!emailDigestStore.isPrintMode && (
                      <ReportLink
                        testId={Selectors.payerViewClaimsLink}
                        href={emailDigestStore.topDenialInsightsPayerClaimsUrl}
                        variant="panel"
                      >
                        {t(`${TRANS_BASE}.viewClaims`)}
                      </ReportLink>
                    )}
                  </>
                )}
              />
            </div>

            {/* Code card */}
            <div
              data-testid={Selectors.codePanel}
              className="flex flex-col rounded-lg border border-gray-200 px-4 py-4 shadow-sm print:break-inside-avoid"
            >
              <Eyebrow testId={Selectors.codePanelLabel} className="mb-3">
                {t(`${TRANS_BASE}.codeLabel`)}
              </Eyebrow>
              <DisplayValue
                value={emailDigestStore.topDenialInsightsCode}
                render={code => (
                  <>
                    <div data-testid={Selectors.denialCode}>
                      <DenialCode value={code} size="lg" />
                    </div>
                    {!emailDigestStore.isPrintMode &&
                      emailDigestStore.canNavigateTopDenialInsightsCodeClaims && (
                        <ReportLink
                          testId={Selectors.codeViewClaimsLink}
                          href={emailDigestStore.topDenialInsightsCodeClaimsUrl}
                          variant="panel"
                        >
                          {t(`${TRANS_BASE}.viewClaims`)}
                        </ReportLink>
                      )}
                  </>
                )}
              />
            </div>
          </div>
        )}
      </div>
    )
  }
)
