import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import type { AgGridReact } from 'ag-grid-react'
import { Plus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Button } from '@/service-design-system'
import { DataGrid } from '@/src/components/ui/DataGrid'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { createStandardChargesFilterOverrides } from '../../shared/createStandardChargesFilterOverrides'
import { createColumnDefinitions } from './ContractStandardChargesColumnDefinitions'
import { handleRowClick } from './ContractStandardChargesRoute.handlers'

interface ContractStandardChargesRouteProps {
  contractId: string
  drawerStore: DrawerStore<ContractChargeEntity>
}

export const ContractStandardChargesRoute = observer(
  ({ contractId, drawerStore }: ContractStandardChargesRouteProps) => {
    const { t } = useTypedI18n()
    const navigate = useNavigate()
    const params = useParams({ strict: false })
    const { contractsStore, payersStore } = useStores()
    const contractChargesStore = contractsStore.getChargesStore(contractId)
    const urlState = useSearch({
      from: ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES
    })
    const gridRef = useRef<AgGridReact<ContractChargeEntity>>(null)

    // Handler for add charge button
    const handleAddChargeClick = useCallback(() => {
      // Get the contract details to obtain the payer ID
      const contractDetailsStore = contractsStore.getDetailsStore(contractId)
      const payerId = contractDetailsStore.contractDetails?.payer_id || ''

      // Enter create mode in the charges store with the contract's payer ID
      contractChargesStore.enterCreateMode(payerId)

      // Navigate to the new charge drawer route
      navigate({
        to: ROUTES.TRUE_PAY_NEW_STANDARD_CHARGE,
        params: {
          contractId
        }
      })
    }, [contractId, contractChargesStore, contractsStore, navigate])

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

    // Memoize the row click handler to prevent re-creation on every render
    const onRowClicked = useCallback(
      handleRowClick(drawerStore, navigate, contractId),
      [drawerStore, navigate, contractId]
    )

    // Create filter UI overrides with translations
    const filterUIOverrides = useMemo(
      () =>
        createStandardChargesFilterOverrides(contractChargesStore, payersStore),
      [contractChargesStore, payersStore]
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
            variant="outline"
            subVariant="primary"
            iconBefore={<Plus size={16} />}
            onClick={handleAddChargeClick}
            className="ml-2"
          >
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.actions.addCharge'
            )}
          </Button>
        }
        urlSync={{
          routePattern: ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES,
          urlState,
          routeParams: { contractId }
        }}
        onRowClicked={onRowClicked}
        getRowClass={getRowClass}
      />
    )
  }
)
