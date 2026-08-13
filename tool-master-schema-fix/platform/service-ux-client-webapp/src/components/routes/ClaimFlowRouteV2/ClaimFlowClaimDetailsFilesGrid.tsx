import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Stack } from '@/service-design-system'
import { DataGrid, DataGridViewport } from '@/src/components/ui/DataGrid'
import type { ClaimFlowClaimDetailsFilesTabStore } from '@/src/stores/ClaimFlowClaimDetailsFilesTabStore'
import { createColumnDefinitions } from './ClaimFlowClaimDetailsFilesColumnDefinitions'
import { handleRowClick } from './ClaimFlowClaimDetailsFilesTab.handlers'

const Selectors = TestSelectors.webapp.ClaimFlowClaimDetailsFilesTabSelectors

interface ClaimFlowClaimDetailsFilesGridProps {
  store: ClaimFlowClaimDetailsFilesTabStore
}

/**
 * DataGrid wrapper for the claim-details files tab.
 */
export const ClaimFlowClaimDetailsFilesGrid = observer(
  function ClaimFlowClaimDetailsFilesGrid({
    store
  }: ClaimFlowClaimDetailsFilesGridProps) {
    return (
      <Stack spacing={3}>
        <DataGridViewport>
          <DataGrid
            store={store}
            createColumnDefinitions={t => createColumnDefinitions(t, store)}
            onRowClicked={handleRowClick(store)}
            testIdKey={Selectors.dataGridKey}
          />
        </DataGridViewport>
      </Stack>
    )
  }
)
