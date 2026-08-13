import { useRouter } from '@tanstack/react-router'
import type { ICellRendererParams } from 'ag-grid-community'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicMenu, MenuItem } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { ROUTES } from '@/src/config/routeConstants'
import type { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import { ExportType, usePageExport } from '@/src/hooks/usePageExport'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.emailDigest.drawer.tabs.reports.actions' as const
const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

export function buildReportUrl(
  entity: EmailDigestReportEntity,
  router: ReturnType<typeof useRouter>,
  printMode = false
): string {
  const location = router.buildLocation({
    to: ROUTES.EMAIL_DIGEST_REPORT,
    params: { reportId: entity.id },
    search: { access_token: entity.accessToken, print: printMode || undefined }
  })
  return `${window.location.origin}${location.href}`
}

/**
 * Row actions cell renderer for the Generated Reports grid.
 * Provides "View Report" and "Download Report" actions for each report row.
 */
export function ReportActionsCell({
  data
}: ICellRendererParams<EmailDigestReportEntity>) {
  const { t } = useTypedI18n()
  const router = useRouter()
  const { exportPage, isExporting } = usePageExport()

  if (!data) return null

  const handleViewReport = () => {
    window.open(buildReportUrl(data, router), '_blank')
  }

  const handleDownloadReport = async () => {
    await exportPage({
      url: buildReportUrl(data, router, true),
      type: ExportType.PDF,
      fileName: data.title
    })
  }

  return (
    <BasicMenu
      ariaLabel={t(`${TRANS_BASE}.moreOptions`)}
      variant="ghost"
      size="icon"
      icon={<StandardIcon type="more" />}
      autoFocus={false}
      tooltip={{
        content: t(`${TRANS_BASE}.moreOptions`)
      }}
      testIdKey={EmailDigestDrawerSelectors.reportActionsMenuKey}
    >
      <MenuItem
        id={EmailDigestDrawerSelectors.reportActionsViewKey}
        textValue={t(`${TRANS_BASE}.viewReport`)}
        onAction={handleViewReport}
      >
        <StandardIcon type="viewDetails" />
        {t(`${TRANS_BASE}.viewReport`)}
      </MenuItem>
      <MenuItem
        id={EmailDigestDrawerSelectors.reportActionsDownloadKey}
        textValue={t(`${TRANS_BASE}.downloadReport`)}
        onAction={handleDownloadReport}
        isDisabled={isExporting}
      >
        <StandardIcon type="download" />
        {t(`${TRANS_BASE}.downloadReport`)}
      </MenuItem>
    </BasicMenu>
  )
}
