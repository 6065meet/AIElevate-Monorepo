import { FileCheck } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { DisplayValue, Heading, Paragraph } from '@/service-design-system'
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
    const { t } = rootStore.i18nHelpers
    const hasData = emailDigestStore.topDenialInsightsTotalDenials != null

    return (
      <div
        data-testid={Selectors.container}
        className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm"
      >
        {/* Card header: purple tint, icon, title + subtitle, total denials badge */}
        <div className="flex items-center gap-3 bg-purple-50 px-6 py-4">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-purple-100">
            <FileCheck aria-hidden="true" className="h-5 w-5 text-purple-700" />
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
              <div className="text-right">
                <p
                  data-testid={Selectors.totalDenials}
                  className="text-xl font-bold text-gray-900"
                >
                  {t('common.unitsFull.count', { count: total })}
                </p>
                <p
                  data-testid={Selectors.totalDenialsLabel}
                  className="text-xs font-semibold uppercase tracking-wide text-gray-500"
                >
                  {t(`${TRANS_BASE}.denials`)}
                </p>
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
              className="flex flex-col rounded-lg border border-gray-200 px-4 py-4 shadow-sm"
            >
              <p
                data-testid={Selectors.payerPanelLabel}
                className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500"
              >
                {t(`${TRANS_BASE}.payerLabel`)}
              </p>
              <DisplayValue
                value={emailDigestStore.topDenialInsightsPayerName}
                render={payerName => (
                  <>
                    <ContractPayerNameAndIcon
                      payerName={payerName}
                      className="text-sm font-bold text-gray-900"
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
              className="flex flex-col rounded-lg border border-gray-200 px-4 py-4 shadow-sm"
            >
              <p
                data-testid={Selectors.codePanelLabel}
                className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500"
              >
                {t(`${TRANS_BASE}.codeLabel`)}
              </p>
              <DisplayValue
                value={emailDigestStore.topDenialInsightsCode}
                render={code => (
                  <>
                    <div data-testid={Selectors.denialCode}>
                      <DenialCode value={code} size="lg" />
                    </div>
                    {!emailDigestStore.isPrintMode && (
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
