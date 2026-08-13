import { Download } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Button, LoadingSpinner } from '@/service-design-system'
import { usePageExport } from '@/src/hooks/usePageExport'
import { useStores } from '@/src/hooks/useStores'
import {
  EMAIL_DIGEST_REPORT_TRANS_BASE,
  EmailDigestReportRouteSelectors
} from './EmailDigestReportRoute.constants'
import { handleExportPdf } from './EmailDigestReportRoute.handlers'

/**
 * Fixed download overlay shown only in interactive view mode.
 */
export const EmailDigestReportRouteDownloadOverlay = observer(
  function EmailDigestReportRouteDownloadOverlay() {
    const { emailDigestStore, rootStore } = useStores()
    const { exportPage, isExporting } = usePageExport()
    const { t } = rootStore.i18nHelpers

    return (
      <div className="email-digest-report-download-overlay">
        <Button
          testIdKey={EmailDigestReportRouteSelectors.footer.downloadPdfKey}
          onClick={() =>
            handleExportPdf(exportPage, emailDigestStore.reportTitle)
          }
          variant="default"
          iconBefore={
            isExporting ? (
              <LoadingSpinner width="1rem" />
            ) : (
              <Download size={16} aria-hidden="true" />
            )
          }
          className="whitespace-nowrap"
          isDisabled={isExporting}
        >
          {isExporting
            ? t(
                `${EMAIL_DIGEST_REPORT_TRANS_BASE}.footer.downloadPdfDownloading`
              )
            : t(`${EMAIL_DIGEST_REPORT_TRANS_BASE}.footer.downloadPdf`)}
        </Button>
      </div>
    )
  }
)
