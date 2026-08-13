import { ArrowRight } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { BrandLogo, Button } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { dateValueDateToISODateString } from '@/src/libs/helpers/dates'
import { DashboardStore } from '@/src/stores/DashboardStore'
import {
  EMAIL_DIGEST_REPORT_TRANS_BASE,
  EmailDigestReportRouteSelectors
} from './EmailDigestReportRoute.constants'
import { handleViewDashboard } from './EmailDigestReportRoute.handlers'

type EmailDigestReportRouteFooterProps = {
  showDashboardButton: boolean
}

/**
 * Footer section for the public email digest report.
 */
export const EmailDigestReportRouteFooter = observer(
  function EmailDigestReportRouteFooter({
    showDashboardButton
  }: EmailDigestReportRouteFooterProps) {
    const { emailDigestStore, rootStore } = useStores()
    const { t } = rootStore.i18nHelpers

    const reportStartDate = emailDigestStore.reportStartDate
    const reportEndDate = emailDigestStore.reportEndDate
    const dashboardUrl = DashboardStore.buildStateUrl(
      emailDigestStore.reportOrganizationIds,
      reportStartDate ? dateValueDateToISODateString(reportStartDate) : null,
      reportEndDate ? dateValueDateToISODateString(reportEndDate) : null
    )

    return (
      <footer
        data-testid={EmailDigestReportRouteSelectors.footer.container}
        className="email-digest-report-footer px-8 py-12 text-center print:break-inside-avoid"
      >
        <div
          data-testid={EmailDigestReportRouteSelectors.footer.logo}
          className="mb-8 flex justify-center"
        >
          <BrandLogo dark={true} width="153px" />
        </div>

        {showDashboardButton && (
          <div className="mb-8">
            <Button
              testIdKey={EmailDigestReportRouteSelectors.footer.ctaButtonKey}
              onClick={handleViewDashboard(dashboardUrl)}
              variant="default"
              iconAfter={<ArrowRight size={20} aria-hidden="true" />}
              className="whitespace-nowrap"
            >
              {t(`${EMAIL_DIGEST_REPORT_TRANS_BASE}.footer.viewDashboard`)}
            </Button>
          </div>
        )}

        <p
          className="text-xs text-white/60"
          data-testid={EmailDigestReportRouteSelectors.footer.copyright}
        >
          {t(`${EMAIL_DIGEST_REPORT_TRANS_BASE}.footer.copyright`)}
        </p>
      </footer>
    )
  }
)
