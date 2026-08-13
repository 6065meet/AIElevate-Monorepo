import { useLocation, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useMemo } from 'react'
import { Stack } from '@/service-design-system'
import {
  CLAIM_FLOW_V2_APPEAL_STATUS_SCHEMA,
  getClaimFlowV2AppealStatusVariant
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2AppealStatus'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid, DataGridViewport } from '@/src/components/ui/DataGrid'
import EdiDownload from '@/src/components/ui/EdiDownload'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ClaimFlowEncounterClaimsV2Store } from '@/src/stores/ClaimFlowEncounterClaimsV2Store'
import { matchesRoutePattern } from '@/src/utils/routeHelpers'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'
import { createPayerNameFilterOptionRenderer } from '../TruePayRoute/shared/PayerFilterRenderer'
import {
  ClaimFlowV2AppealStatusTag,
  createClaimFlowV2DenialCodeFilterUIConfig
} from './ClaimFlowClaimsTabCellRenderers'
import { handleRowClick } from './ClaimFlowEncounterClaimsList.handlers'
import {
  type ClaimFlowEncounterClaimsFilterKey,
  claimFlowEncounterClaimsSearchSchema
} from './ClaimFlowEncounterClaimsList.schemas'
import { createColumnDefinitions } from './ClaimFlowEncounterClaimsListColumnDefinitions'
import { getClaimFlowV2ExpiredRowClass } from './claimFlowV2DaysUntilDue'

interface ClaimFlowEncounterClaimsListProps {
  encounterId: string
  /** Resolved organization of the encounter; scopes the claims to it. */
  organizationId?: string
}

export const ClaimFlowEncounterClaimsList = observer(
  function ClaimFlowEncounterClaimsList({
    encounterId,
    organizationId
  }: ClaimFlowEncounterClaimsListProps) {
    const { rootStore } = useStores()
    const { t } = useTypedI18n()
    const location = useLocation()
    const encounterClaimsStore = useMemo(
      () =>
        new ClaimFlowEncounterClaimsV2Store(
          rootStore,
          encounterId,
          organizationId
        ),
      [rootStore, encounterId, organizationId]
    )
    const rawUrlState = useSearch({ strict: false })
    const parsedUrlState =
      claimFlowEncounterClaimsSearchSchema.safeParse(rawUrlState)
    const urlState = parsedUrlState.success ? parsedUrlState.data : {}
    const ediForDownload = encounterClaimsStore.ediForDownload
    const isEncounterDetailsRoute = matchesRoutePattern(
      '/claim-flow/2/encounters/$encounterId/details',
      { encounterId },
      location.pathname
    )
    const filterUIOverrides: Partial<
      Record<ClaimFlowEncounterClaimsFilterKey, FilterUIConfig>
    > = {
      payerName: {
        renderOption: createPayerNameFilterOptionRenderer(),
        renderLabel: (value: string) => value
      },
      denialCodes: createClaimFlowV2DenialCodeFilterUIConfig(t),
      appealStatus: {
        triggerLabelMode: 'tags',
        tagShape: 'pill',
        getTagVariant: item => {
          const appealStatus = parseSchemaValue(
            CLAIM_FLOW_V2_APPEAL_STATUS_SCHEMA,
            item.value
          )

          return appealStatus
            ? getClaimFlowV2AppealStatusVariant(appealStatus)
            : undefined
        },
        renderOption: (value, label) => {
          const appealStatus = parseSchemaValue(
            CLAIM_FLOW_V2_APPEAL_STATUS_SCHEMA,
            value
          )

          return appealStatus ? (
            <ClaimFlowV2AppealStatusTag appealStatus={appealStatus} />
          ) : (
            label
          )
        }
      }
    }

    return (
      <Stack spacing={3}>
        {ediForDownload && (
          <EdiDownload
            edi={ediForDownload}
            setEdiForDownload={encounterClaimsStore.setEdiForDownload.bind(
              encounterClaimsStore
            )}
            translationBase="routes.claimFlow.2.tabs.claims.downloadEdiFile"
          />
        )}
        <DataGridViewport>
          <DataGrid
            store={encounterClaimsStore}
            createColumnDefinitions={t =>
              createColumnDefinitions(t, encounterClaimsStore)
            }
            filterUIOverrides={filterUIOverrides}
            onRowClicked={handleRowClick(encounterClaimsStore)}
            getRowClass={getClaimFlowV2ExpiredRowClass}
            urlSync={
              isEncounterDetailsRoute
                ? {
                    routePattern:
                      '/claim-flow/2/encounters/$encounterId/details',
                    urlState,
                    routeParams: { encounterId }
                  }
                : undefined
            }
          />
        </DataGridViewport>
      </Stack>
    )
  }
)
