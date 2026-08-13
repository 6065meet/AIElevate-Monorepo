import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createClaimFlowV2DenialCodeFilterUIConfig } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimsTabCellRenderers'
import { ClaimFlowV2StatusTag } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowV2CellRenderers/ClaimFlowV2StatusTag'
import {
  CLAIM_FLOW_V2_ENCOUNTER_STATUS_SCHEMA,
  getClaimFlowV2EncounterStatusLabel
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2EncounterStatus'
import { getClaimFlowV2StatusVariant } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2Status'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'
import { createPayerNameFilterOptionRenderer } from '../TruePayRoute/shared/PayerFilterRenderer'
import { handleRowClick } from './ClaimFlowEncountersTab.handlers'
import {
  type ClaimFlowEncountersV2FilterKey,
  claimFlowEncountersV2SearchSchema
} from './ClaimFlowEncountersTab.schemas'
import { createColumnDefinitions } from './ClaimFlowEncountersTabColumnDefinitions'
import { getClaimFlowV2ExpiredRowClass } from './claimFlowV2DaysUntilDue'

export default observer(function ClaimFlowEncountersTab() {
  const { claimFlowEncountersV2Store } = useStores()
  const { t } = useTypedI18n()
  const rawUrlState = useSearch({ strict: false })
  const parsedUrlState =
    claimFlowEncountersV2SearchSchema.safeParse(rawUrlState)
  const urlState = parsedUrlState.success ? parsedUrlState.data : {}
  const filterUIOverrides: Partial<
    Record<ClaimFlowEncountersV2FilterKey, FilterUIConfig>
  > = {
    payerName: {
      renderOption: createPayerNameFilterOptionRenderer(),
      renderLabel: (value: string) => value
    },
    denialCodes: createClaimFlowV2DenialCodeFilterUIConfig(t),
    status: {
      triggerLabelMode: 'tags',
      tagShape: 'pill',
      getTagVariant: item => {
        const status = parseSchemaValue(
          CLAIM_FLOW_V2_ENCOUNTER_STATUS_SCHEMA,
          item.value
        )

        return status ? getClaimFlowV2StatusVariant(status) : undefined
      },
      renderOption: (value, label) => {
        const status = parseSchemaValue(
          CLAIM_FLOW_V2_ENCOUNTER_STATUS_SCHEMA,
          value
        )

        return status ? (
          <ClaimFlowV2StatusTag
            status={status}
            label={label || getClaimFlowV2EncounterStatusLabel(t, status)}
          />
        ) : (
          label
        )
      }
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex-1 min-h-0">
        <DataGrid
          store={claimFlowEncountersV2Store}
          createColumnDefinitions={createColumnDefinitions}
          filterUIOverrides={filterUIOverrides}
          onRowClicked={handleRowClick(claimFlowEncountersV2Store)}
          getRowClass={getClaimFlowV2ExpiredRowClass}
          urlSync={{
            routePattern: '/claim-flow/2/encounters',
            urlState,
            routeParams: {}
          }}
        />
      </div>
    </div>
  )
})
