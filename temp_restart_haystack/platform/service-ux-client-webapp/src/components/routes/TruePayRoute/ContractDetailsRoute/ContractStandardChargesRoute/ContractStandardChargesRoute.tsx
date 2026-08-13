import { useParams, useSearch } from '@tanstack/react-router'
import type { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { ROUTES } from '@/src/config/routeConstants'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { createStandardChargesFilterOverrides } from '../../shared/createStandardChargesFilterOverrides'
import { createColumnDefinitions } from './ContractStandardChargesColumnDefinitions'
import {
  handleAddCharge,
  handleRowClick
} from './ContractStandardChargesRoute.handlers'

interface ContractStandardChargesRouteProps {
  contractId: string
  drawerStore: DrawerStore<ContractChargeEntity>
}

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges' as const

export const ContractStandardChargesRoute = observer(
  ({ contractId, drawerStore }: ContractStandardChargesRouteProps) => {
    const { t } = useTypedI18n()
    const params = useParams({ strict: false })
    const { contractsStore } = useStores()
    const contractChargesStore = contractsStore.getChargesStore(contractId)
    const urlState = useSearch({
      from: ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES
    })
    const gridRef = useRef<AgGridReact<ContractChargeEntity>>(null)

    // Determine if drawer is open and which charge is selected
    // Only highlight if both the URL has the charge ID AND the drawer is open
    const selectedChargeId = useMemo(() => {
      if (!drawerStore.isOpen) return null
      // Use TanStack Router params instead of regex for route matching
      return params.standardChargeId ?? null
    }, [params.standardChargeId, drawerStore.isOpen])

    // Track the previous selected charge ID to optimize redrawing
    const prevSelectedChargeIdRef = useRef<string | null>(null)

    // Refresh row styles when selectedChargeId changes (drawer opens/closes)
    // Uses efficient O(1) node lookup instead of O(n) iteration
    useEffect(() => {
      const prevId = prevSelectedChargeIdRef.current
      const currentId = selectedChargeId

      // Store current ID for next comparison
      prevSelectedChargeIdRef.current = currentId

      // If nothing changed, skip
      if (prevId === currentId) return

      if (!gridRef.current?.api) return

      const api = gridRef.current.api

      // Build array of row IDs to refresh
      const rowIds: string[] = []
      if (prevId) rowIds.push(prevId)
      if (currentId && currentId !== prevId) rowIds.push(currentId)

      if (rowIds.length === 0) return

      // Use setTimeout to defer the refresh and prevent blocking
      const timeoutId = setTimeout(() => {
        // Use getRowNode which is O(1) lookup instead of forEachNode O(n)
        // This works because the grid is configured with getRowId: params => params.data.id
        const nodesToRedraw = rowIds
          .map(id => api.getRowNode(id))
          .filter(node => node != null)

        if (nodesToRedraw.length > 0) {
          // Use redrawRows to update the row classes applied via getRowClass
          api.redrawRows({ rowNodes: nodesToRedraw })
        }
      }, 0)

      // Cleanup: cancel the timeout if the component unmounts or selectedChargeId changes
      return () => {
        clearTimeout(timeoutId)
      }
    }, [selectedChargeId])

    // Add row highlighting for selected charge - uses custom CSS class with !important
    const getRowClass = useCallback(
      (params: { data?: ContractChargeEntity }) => {
        if (params.data?.id === selectedChargeId) {
          return 'selected-row-highlight'
        }
        return ''
      },
      [selectedChargeId]
    )

    // Create filter UI overrides with translations
    const filterUIOverrides = useMemo(
      () => createStandardChargesFilterOverrides(),
      []
    )

    return (
      <DataGrid
        ref={gridRef}
        store={contractChargesStore}
        createColumnDefinitions={(t, _store) =>
          createColumnDefinitions(t, contractChargesStore, drawerStore)
        }
        filterUIOverrides={filterUIOverrides}
        customActions={
          <Button
            iconBefore={<StandardIcon type="create" />}
            onClick={handleAddCharge(contractChargesStore)}
            className="ml-2"
            testIdKey={
              TestSelectors.webapp.ContractStandardChargesRouteSelectors
                .addChargeButtonKey
            }
          >
            {t(`${TRANS_BASE}.actions.addCharge`)}
          </Button>
        }
        urlSync={{
          routePattern: ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES,
          urlState,
          routeParams: { contractId }
        }}
        onRowClicked={handleRowClick(contractChargesStore)}
        getRowClass={getRowClass}
      />
    )
  }
)
