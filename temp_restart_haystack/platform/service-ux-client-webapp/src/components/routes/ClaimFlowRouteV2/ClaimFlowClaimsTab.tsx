import { useNavigate } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetClaimsQuery } from '@/src/queries/useGetClaimsQuery'

const TRANS_BASE = 'routes.claimFlow.2.tabs.claims' as const

export default function ClaimFlowClaimsTab() {
  const { t } = useTypedI18n()
  const navigate = useNavigate()

  const claimsQuery = useGetClaimsQuery({ pageSize: 1 })
  const firstClaimId = claimsQuery.data?.claims[0]?.uniqueId

  return (
    <div className="space-y-3">
      <p>{t(`${TRANS_BASE}.placeholder`)}</p>
      {firstClaimId && (
        <div className="flex flex-wrap gap-4 text-sm">
          <button
            type="button"
            className="text-primary underline underline-offset-2"
            onClick={() =>
              navigate({
                to: ROUTES.CLAIM_FLOW_V2_CLAIM_DETAILS,
                params: { claimId: firstClaimId }
              })
            }
          >
            Open sample claim details
          </button>
          <button
            type="button"
            className="text-primary underline underline-offset-2"
            onClick={() =>
              navigate({
                to: ROUTES.CLAIM_FLOW_V2_CLAIM_SERVICES,
                params: { claimId: firstClaimId }
              })
            }
          >
            Open sample claim services
          </button>
        </div>
      )}
    </div>
  )
}
