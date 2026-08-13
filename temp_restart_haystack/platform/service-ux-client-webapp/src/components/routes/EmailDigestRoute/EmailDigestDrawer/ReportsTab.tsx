import { useRouter, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { createReportsColumnDefinitions } from './ReportsColumnDefinitions'
import { handleRowClick } from './ReportsTab.handlers'

interface ReportsTabProps {
  schedulerId: string
}

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

export const ReportsTab = observer(function ReportsTab({
  schedulerId
}: ReportsTabProps) {
  const { emailDigestStore } = useStores()
  const router = useRouter()
  const reportsStore = emailDigestStore.getReportsStore(schedulerId)
  const routeParams = useMemo(() => ({ schedulerId }), [schedulerId])
  const urlState = useSearch({
    from: ROUTES.EMAIL_DIGEST_EDIT_REPORTS
  })

  return (
    <div
      className="h-full px-6 py-4"
      data-testid={EmailDigestDrawerSelectors.generatedReportsContent}
    >
      <DataGrid
        store={reportsStore}
        createColumnDefinitions={createReportsColumnDefinitions}
        onRowClicked={handleRowClick(router)}
        urlSync={{
          routePattern: ROUTES.EMAIL_DIGEST_EDIT_REPORTS,
          urlState,
          routeParams
        }}
      />
    </div>
  )
})
