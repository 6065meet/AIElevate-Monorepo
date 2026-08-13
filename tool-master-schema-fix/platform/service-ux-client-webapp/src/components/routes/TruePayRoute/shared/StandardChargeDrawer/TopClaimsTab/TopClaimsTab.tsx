import { useNavigate, useParams } from '@tanstack/react-router'
import type { AgGridReact } from 'ag-grid-react'
import { ArrowRight } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useMemo, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Paragraph } from '@/service-design-system'
import FancyDataTable from '@/src/components/ui/FancyDataTable'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useDrawerStore } from '../StandardChargeDrawerLayout.hooks'
import { buildColumnDefs } from './TopClaimsTab.columns'
import { NoRowsOverlay } from './TopClaimsTab.components'
import {
  getRowClass,
  handleGoToTopClaims,
  handleRowClick,
  onGridReady
} from './TopClaimsTab.handlers'
import { useTopClaimsData } from './TopClaimsTab.hooks'
import type { TopClaim } from './TopClaimsTab.types'

export const TopClaimsTab = observer(function TopClaimsTab() {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const gridRef = useRef<AgGridReact<TopClaim>>(null)
  const { contractId } = useParams({ strict: false })

  // Get drawer store from context (not from useStores!)
  const { drawerStore } = useDrawerStore(contractId)

  // Get payersStore to look up payer name
  const { payersStore, rbacStore } = useStores()

  // Get charge data from drawer
  const charge = drawerStore.data

  // Get payer from payersStore using internal payerId from the charge
  const payer = charge?.payerId
    ? payersStore.getPayerById(charge.payerId)
    : undefined

  // Get payer name - prefer charge's payer_name field, fallback to payer store lookup
  const payerName = charge?.payerName || payer?.name

  // Get external payer ID from payer store for matching with claims
  const externalPayerId = payer?.externalPayerId

  // Fetch top claims data with parameters from the charge
  // Note: externalPayerId is used to match claim.payer.id
  const { claims, isLoading } = useTopClaimsData(
    charge?.codeType,
    charge?.code,
    externalPayerId,
    payerName
  )

  // Define column definitions
  const columnDefs = useMemo(() => buildColumnDefs(t), [t])

  const getRowClassCallback = useCallback(() => getRowClass(), [])
  const onGridReadyCallback = useCallback(
    (event: Parameters<typeof onGridReady>[0]) => {
      onGridReady(event)
    },
    []
  )

  return (
    <div
      className="flex flex-col h-full"
      data-testid={
        TestSelectors.pages.ContractStandardChargesRouteSelectors.topClaimsTab
          .containerKey
      }
    >
      {/* Description */}
      <Paragraph component="div" variant="body" tone="muted" className="mb-4">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.description'
        )}
      </Paragraph>

      {/* Table */}
      <div className="flex-1 min-h-0">
        <FancyDataTable<TopClaim>
          ref={gridRef}
          columnDefs={columnDefs}
          rowData={claims}
          loading={isLoading}
          pagination={false}
          domLayout="autoHeight"
          noRowsOverlayComponent={NoRowsOverlay}
          className="ag-theme-quartz h-full"
          suppressRowSelection={true}
          onRowClicked={event => handleRowClick(navigate, event, rbacStore)}
          getRowClass={getRowClassCallback}
          onGridReady={onGridReadyCallback}
        />
      </div>

      {/* Go to Top Claims Button */}
      {claims.length > 0 && (
        <div className="mt-4 flex justify-end">
          <Button
            variant="outline"
            onClick={() => handleGoToTopClaims(navigate, claims, rbacStore)}
            iconBefore={<ArrowRight size={16} />}
            data-testid={
              TestSelectors.pages.ContractStandardChargesRouteSelectors
                .topClaimsTab.goToTopClaimsButton
            }
          >
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.goToTopClaims'
            )}
          </Button>
        </div>
      )}
    </div>
  )
})
