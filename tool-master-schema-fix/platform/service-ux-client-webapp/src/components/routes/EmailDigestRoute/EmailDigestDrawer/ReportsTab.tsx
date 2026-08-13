import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useMemo, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { usePageExport } from '@/src/hooks/usePageExport'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { EmailDigestReportsStore } from '@/src/stores/EmailDigestReportsStore'
import { createReportsColumnDefinitions } from './ReportsColumnDefinitions'
import { handleExportSelected } from './ReportsTab.handlers'

interface ReportsTabProps {
  schedulerId: string
}

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer.tabs.reports' as const

export const ReportsTab = observer(function ReportsTab({
  schedulerId
}: ReportsTabProps) {
  const { emailDigestStore } = useStores()
  const reportsStore = emailDigestStore.getReportsStore(schedulerId)
  const routeParams = useMemo(() => ({ schedulerId }), [schedulerId])
  const urlState = useSearch({
    from: '/email-digest/$schedulerId/edit/reports'
  })
  const { t } = useTypedI18n()
  const { exportPage, isExporting: isSingleExporting } = usePageExport()
  const [isBulkExporting, setIsBulkExporting] = useState(false)
  const isExporting = isSingleExporting || isBulkExporting

  /**
   * Custom actions rendered in the DataGrid toolbar.
   *
   * - Count label: always shown when any row is selected.
   *   Turns red when the selection exceeds MAX_BULK_SELECTION (via header checkbox).
   * - Export button: only shown once a selection exists.
   *   Disabled while an export is in-flight.
   *   Clicking while over the limit fires an error toast instead.
   */
  const exportActions = reportsStore.hasSelectedRows ? (
    <div className="flex items-center gap-4">
      <span
        className={`text-sm font-medium ${reportsStore.isBulkSelectionOverLimit ? 'text-token-error-text' : ''}`}
        data-testid={EmailDigestDrawerSelectors.reportSelectedCountLabel}
      >
        {t(`${TRANS_BASE}.bulkExport.selectedCountLabel`, {
          count: reportsStore.selectedRowCount,
          max: EmailDigestReportsStore.MAX_BULK_SELECTION
        })}
      </span>
      <Button
        testIdKey={EmailDigestDrawerSelectors.exportSelectedReportsKey}
        variant="default"
        size="sm"
        isDisabled={isExporting}
        onClick={handleExportSelected({
          exportPage,
          reportsStore,
          setIsBulkExporting
        })}
        iconBefore={<StandardIcon type="download" />}
      >
        {t(`${TRANS_BASE}.bulkExport.button`)}
      </Button>
    </div>
  ) : null

  return (
    <div
      className="h-full px-6 py-4"
      data-testid={EmailDigestDrawerSelectors.generatedReportsContent}
    >
      <DataGrid
        store={reportsStore}
        createColumnDefinitions={t =>
          createReportsColumnDefinitions(t, reportsStore)
        }
        customActions={exportActions}
        rowSelection="multiple"
        urlSync={{
          routePattern: '/email-digest/$schedulerId/edit/reports',
          urlState,
          routeParams
        }}
      />
    </div>
  )
})
