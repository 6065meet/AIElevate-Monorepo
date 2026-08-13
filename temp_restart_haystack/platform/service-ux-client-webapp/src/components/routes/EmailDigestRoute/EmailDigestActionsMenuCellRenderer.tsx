import { useRouter } from '@tanstack/react-router'
import type { ICellRendererParams } from 'ag-grid-community'
import { TestSelectors } from '@/library-common-resources/testing'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import { ExportType, usePageExport } from '@/src/hooks/usePageExport'
import { useStores } from '@/src/hooks/useStores'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import { buildReportUrl } from './EmailDigestDrawer/ReportActionsCell'
import {
  handleSchedulerDeletion,
  handleSchedulerDirectEdit,
  handleSchedulerEdition,
  handleViewGeneratedReports
} from './EmailDigestRoute.handlers'

const EmailDigestRouteSelectors = TestSelectors.webapp.EmailDigestRouteSelectors
const TRANS_BASE = 'routes.emailDigest.rowActionsMenu' as const

/**
 * Cell renderer for the email digest schedulers actions menu
 */
export const EmailDigestActionsMenuCellRenderer = (
  params: ICellRendererParams<EmailDigestSchedulerEntity> & {
    store: EmailDigestStore
  }
) => {
  const { rootStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const router = useRouter()
  const { exportPage } = usePageExport()

  if (!params.data) return null

  const handleDownloadReport = async (
    scheduler: EmailDigestSchedulerEntity
  ) => {
    try {
      const latestReport = await params.store.fetchLatestReport(scheduler.id)

      if (!latestReport) {
        params.store.ui.toast({
          title: t(`${TRANS_BASE}.noReportsAvailable`),
          variant: 'destructive'
        })
        return
      }

      await exportPage({
        url: buildReportUrl(latestReport, router, true),
        type: ExportType.PDF,
        fileName: latestReport.title
      })
    } catch (error) {
      params.store.logger.error('Failed to download latest report:', error)
      params.store.ui.toast({
        title: t(`${TRANS_BASE}.downloadReportError`),
        variant: 'destructive'
      })
    }
  }

  const menuItems: ActionsMenuItem<EmailDigestSchedulerEntity>[] = [
    {
      id: EmailDigestRouteSelectors.rowActionsViewDetailsKey,
      label: t(`${TRANS_BASE}.viewDetails`),
      icon: StandardIcons.viewDetails,
      onAction: handleSchedulerEdition(params.store)
    },
    {
      id: EmailDigestRouteSelectors.rowActionsViewGeneratedReportsKey,
      label: t(`${TRANS_BASE}.viewGeneratedReports`),
      icon: StandardIcons.viewGeneratedReports,
      onAction: handleViewGeneratedReports(params.store)
    },
    {
      id: EmailDigestRouteSelectors.rowActionsEditModeKey,
      label: t(`${TRANS_BASE}.edit`),
      icon: StandardIcons.edit,
      onAction: handleSchedulerDirectEdit(params.store)
    },
    {
      id: EmailDigestRouteSelectors.rowActionsDownloadReportKey,
      label: t(`${TRANS_BASE}.downloadReport`),
      icon: StandardIcons.download,
      onAction: handleDownloadReport
    },
    {
      id: EmailDigestRouteSelectors.rowActionsDeleteKey,
      label: t('common.labels.delete'),
      icon: StandardIcons.delete,
      onAction: handleSchedulerDeletion(params.store)
    }
  ]

  return (
    <ActionsMenuCellRenderer
      params={params}
      menuItems={menuItems}
      menuTestIdKey={EmailDigestRouteSelectors.rowActionsMenuKey}
    />
  )
}
