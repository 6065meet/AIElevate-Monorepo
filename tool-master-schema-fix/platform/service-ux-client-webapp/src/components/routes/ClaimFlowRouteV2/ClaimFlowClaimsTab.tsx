import { useLocation, useNavigate, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import {
  CLAIM_FLOW_V2_APPEAL_STATUS_SCHEMA,
  getClaimFlowV2AppealStatusVariant
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2AppealStatus'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import { DataGrid } from '@/src/components/ui/DataGrid'
import EdiDownload from '@/src/components/ui/EdiDownload'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { matchesRoutePattern } from '@/src/utils/routeHelpers'
import { parseSchemaValue } from '@/src/utils/validation/zodHelpers'
import { ClaimFlowReportSourceHint } from '../ClaimFlowRoute/components/ClaimFlowReportSourceHint'
import { createPayerNameFilterOptionRenderer } from '../TruePayRoute/shared/PayerFilterRenderer'
import { handleRowClick } from './ClaimFlowClaimsTab.handlers'
import {
  type ClaimFlowClaimsV2FilterKey,
  claimFlowClaimsV2SearchSchema
} from './ClaimFlowClaimsTab.schemas'
import {
  ClaimFlowV2AppealStatusTag,
  createClaimFlowV2DenialCodeFilterUIConfig
} from './ClaimFlowClaimsTabCellRenderers'
import { createColumnDefinitions } from './ClaimFlowClaimsTabColumnDefinitions'
import { getClaimFlowV2ExpiredRowClass } from './claimFlowV2DaysUntilDue'

export default observer(function ClaimFlowClaimsTab() {
  const { t } = useTypedI18n()
  const { claimFlowClaimsV2Store } = useStores()
  const location = useLocation()
  const navigate = useNavigate()
  const rawUrlState = useSearch({ strict: false })
  const parsedUrlState = claimFlowClaimsV2SearchSchema.safeParse(rawUrlState)
  const urlState = parsedUrlState.success ? parsedUrlState.data : {}
  const isFromReportOnMountRef = useRef(Boolean(urlState.fromReport))
  const hasStrippedFromReportRef = useRef(false)
  const ediForDownload = claimFlowClaimsV2Store.ediForDownload
  const isClaimsListRoute = matchesRoutePattern(
    '/claim-flow/2/claims',
    undefined,
    location.pathname
  )
  const filterUIOverrides: Partial<
    Record<ClaimFlowClaimsV2FilterKey, FilterUIConfig>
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

  useEffect(() => {
    claimFlowClaimsV2Store.setHighConfidence(urlState.highConfidence === true)
  }, [claimFlowClaimsV2Store, urlState.highConfidence])

  useEffect(() => {
    if (
      !isClaimsListRoute ||
      !urlState.fromReport ||
      hasStrippedFromReportRef.current
    ) {
      return
    }

    hasStrippedFromReportRef.current = true

    // Strip the transient report-link flag immediately. DataGrid URL sync
    // preserves unmanaged params, so leaving it in search would make the
    // report-source hint persist across later grid rewrites.
    navigate({
      to: '/claim-flow/2/claims',
      search: (previousSearch: Record<string, unknown>) => {
        const { fromReport: _fromReport, ...searchWithoutFromReport } =
          previousSearch

        return searchWithoutFromReport
      },
      hash: location.hash,
      replace: true
    })
  }, [isClaimsListRoute, location.hash, navigate, urlState])

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {ediForDownload && (
        <EdiDownload
          edi={ediForDownload}
          setEdiForDownload={claimFlowClaimsV2Store.setEdiForDownload.bind(
            claimFlowClaimsV2Store
          )}
          translationBase="routes.claimFlow.2.tabs.claims.downloadEdiFile"
        />
      )}
      <div className="flex-1 min-h-0">
        <DataGrid
          store={claimFlowClaimsV2Store}
          createColumnDefinitions={createColumnDefinitions}
          filterUIOverrides={filterUIOverrides}
          onRowClicked={handleRowClick(claimFlowClaimsV2Store)}
          getRowClass={getClaimFlowV2ExpiredRowClass}
          customActions={
            isFromReportOnMountRef.current ? (
              <ClaimFlowReportSourceHint />
            ) : null
          }
          urlSync={
            isClaimsListRoute
              ? {
                  routePattern: '/claim-flow/2/claims',
                  urlState,
                  routeParams: {}
                }
              : undefined
          }
        />
      </div>
    </div>
  )
})
