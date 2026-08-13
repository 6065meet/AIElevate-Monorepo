import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import EdiDownload from '@/src/components/ui/EdiDownload'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'
import { createPayerNameFilterOptionRenderer } from '../TruePayRoute/shared/PayerFilterRenderer'
import { createClaimFlowV2DenialCodeFilterUIConfig } from './ClaimFlowClaimsTabCellRenderers/ClaimFlowV2DenialCodeFilterUI'
import { handleRowClick } from './ClaimFlowServicesTab.handlers'
import {
  type ClaimFlowServicesV2FilterKey,
  claimFlowServicesV2SearchSchema
} from './ClaimFlowServicesTab.schemas'
import { createColumnDefinitions } from './ClaimFlowServicesTabColumnDefinitions'
import { ClaimFlowV2StatusTag } from './ClaimFlowV2CellRenderers/ClaimFlowV2StatusTag'
import { getClaimFlowV2ExpiredRowClass } from './claimFlowV2DaysUntilDue'
import { CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_SCHEMA } from './claimFlowV2ServiceAppealStatus'
import { getClaimFlowV2StatusVariant } from './claimFlowV2Status'

export default observer(function ClaimFlowServicesTab() {
  const { claimFlowServicesV2Store } = useStores()
  const { t } = useTypedI18n()
  const rawUrlState = useSearch({ strict: false })
  const parsedUrlState = claimFlowServicesV2SearchSchema.safeParse(rawUrlState)
  const urlState = parsedUrlState.success ? parsedUrlState.data : {}
  const ediForDownload = claimFlowServicesV2Store.ediForDownload
  const filterUIOverrides: Partial<
    Record<ClaimFlowServicesV2FilterKey, FilterUIConfig>
  > = {
    payer: {
      renderOption: createPayerNameFilterOptionRenderer(),
      renderLabel: (value: string) => value
    },
    // "Denial Codes" filter is backed by the combined CARC/RARC denialCodes
    // field; render coloured denial-code chips in the dropdown and trigger, like
    // the other grids.
    denialCodes: createClaimFlowV2DenialCodeFilterUIConfig(t),
    appealStatus: {
      triggerLabelMode: 'tags',
      tagShape: 'pill',
      getTagVariant: item => {
        const appealStatus = parseSchemaValue(
          CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_SCHEMA,
          item.value
        )

        return appealStatus
          ? getClaimFlowV2StatusVariant(appealStatus)
          : undefined
      },
      renderOption: (value, label) => {
        const appealStatus = parseSchemaValue(
          CLAIM_FLOW_V2_SERVICE_APPEAL_STATUS_SCHEMA,
          value
        )

        return appealStatus ? (
          <ClaimFlowV2StatusTag status={appealStatus} label={label} />
        ) : (
          label
        )
      }
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {ediForDownload && (
        <EdiDownload
          edi={ediForDownload}
          setEdiForDownload={claimFlowServicesV2Store.setEdiForDownload.bind(
            claimFlowServicesV2Store
          )}
          translationBase="routes.claimFlow.2.tabs.services.downloadEdiFile"
        />
      )}
      <div className="flex-1 min-h-0">
        <DataGrid
          store={claimFlowServicesV2Store}
          createColumnDefinitions={createColumnDefinitions}
          filterUIOverrides={filterUIOverrides}
          onRowClicked={handleRowClick(claimFlowServicesV2Store)}
          getRowClass={getClaimFlowV2ExpiredRowClass}
          urlSync={{
            routePattern: '/claim-flow/2/services',
            urlState,
            routeParams: {}
          }}
        />
      </div>
    </div>
  )
})
