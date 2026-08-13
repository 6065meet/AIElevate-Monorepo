import { action } from 'mobx'
import { createElement } from 'react'
import { LoadingSpinner } from '@/service-design-system'
import {
  TransTypedUnsafe,
  TypedTransWithInterpolations
} from '@/src/components/common/TypedTrans'
import { ExportType, type UsePageExportReturn } from '@/src/hooks/usePageExport'
import { downloadBlob } from '@/src/libs/utils'
import { EmailDigestReportsStore } from '@/src/stores/EmailDigestReportsStore'
import { EmailDigestReportPrintRenderModes } from '@/src/utils/emailDigestReportRenderMode'
import { buildReportUrl } from './EmailDigestReportUrl'

const TRANS_BASE = 'routes.emailDigest.drawer.tabs.reports' as const

interface ExportSelectedOptions {
  exportPage: UsePageExportReturn['exportPage']
  reportsStore: EmailDigestReportsStore
  setIsBulkExporting: (isBulkExporting: boolean) => void
}

function showOverLimitToast(reportsStore: EmailDigestReportsStore): void {
  reportsStore.ui.toast({
    variant: 'destructive',
    title: reportsStore.t(`${TRANS_BASE}.bulkExport.overLimitErrorToast`, {
      max: EmailDigestReportsStore.MAX_BULK_SELECTION
    }),
    isDismissable: true
  })
}

function showBulkExportProgressToast(reportsStore: EmailDigestReportsStore) {
  return reportsStore.ui.toast({
    description: createElement(
      'span',
      { className: 'flex gap-4 items-center' },
      createElement(
        'span',
        { className: '-mt-[9px]' },
        createElement(LoadingSpinner)
      ),
      reportsStore.t('common.pageExport.progressToast.description')
    ),
    variant: 'default',
    duration: Number.POSITIVE_INFINITY,
    isDismissable: false
  })
}

function updateExportToastSuccess({
  count,
  exportToast
}: {
  count: number
  exportToast: ReturnType<EmailDigestReportsStore['ui']['toast']>
}): void {
  exportToast.update({
    variant: 'success',
    description: undefined,
    isDismissable: true,
    title: createElement(TransTypedUnsafe, {
      i18nKey: `${TRANS_BASE}.bulkExport.successTitle`,
      count,
      values: { count }
    })
  })
}

function updateExportToastFailure({
  exportToast,
  reportsStore
}: {
  exportToast: ReturnType<EmailDigestReportsStore['ui']['toast']>
  reportsStore: EmailDigestReportsStore
}): void {
  exportToast.update({
    variant: 'destructive',
    description: undefined,
    isDismissable: true,
    title: reportsStore.t(`${TRANS_BASE}.bulkExport.errorTitle`)
  })
}

export function handleExportSelected({
  exportPage,
  reportsStore,
  setIsBulkExporting
}: ExportSelectedOptions) {
  return action(async (): Promise<void> => {
    const selected = reportsStore.selectedRows
    if (selected.length === 0) return

    if (reportsStore.isBulkSelectionOverLimit) {
      showOverLimitToast(reportsStore)
      return
    }

    const urls = selected.map(entity =>
      buildReportUrl(entity, reportsStore.router, {
        renderMode: EmailDigestReportPrintRenderModes.pdf
      })
    )

    if (selected.length === 1) {
      await exportPage({
        url: urls[0],
        type: ExportType.PDF,
        fileName: selected[0].description,
        toastOverrides: {
          successToast: {
            title: createElement(TypedTransWithInterpolations, {
              i18nKey: `${TRANS_BASE}.bulkExport.singleExportSuccessTitle`,
              values: { fileName: selected[0].description }
            })
          },
          errorToast: {
            title: reportsStore.t(`${TRANS_BASE}.bulkExport.errorTitle`)
          }
        }
      })
      reportsStore.clearSelection()
      return
    }

    const exportToast = showBulkExportProgressToast(reportsStore)

    setIsBulkExporting(true)
    try {
      const blob =
        await reportsStore.environment.restService.postBulkPdfDownload(
          urls,
          'email-digest-reports'
        )
      downloadBlob(blob, 'email-digest-reports.zip')
      updateExportToastSuccess({
        count: selected.length,
        exportToast
      })
      reportsStore.clearSelection()
    } catch {
      updateExportToastFailure({
        exportToast,
        reportsStore
      })
    } finally {
      setIsBulkExporting(false)
    }
  })
}
