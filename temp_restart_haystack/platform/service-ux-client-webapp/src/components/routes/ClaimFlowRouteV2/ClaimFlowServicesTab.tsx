import { useNavigate } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetClaimByIdQuery } from '@/src/queries/useGetClaimByIdQuery'
import { useGetClaimsQuery } from '@/src/queries/useGetClaimsQuery'

const TRANS_BASE = 'routes.claimFlow.2.tabs.services' as const
// agentId remains a placeholder until real agent data is available from the API
const PLACEHOLDER_AGENT_ID = 'agent-pink'

export default function ClaimFlowServicesTab() {
  const { t } = useTypedI18n()
  const navigate = useNavigate()

  const claimsQuery = useGetClaimsQuery({ pageSize: 1 })
  const firstClaimId = claimsQuery.data?.claims[0]?.uniqueId

  const claimDetailQuery = useGetClaimByIdQuery(
    { id: firstClaimId ?? '' },
    !!firstClaimId
  )
  const firstServiceId = claimDetailQuery.data?.services[0]?.id

  return (
    <div className="space-y-3">
      <p>{t(`${TRANS_BASE}.placeholder`)}</p>
      {firstServiceId && (
        <div className="flex flex-wrap gap-4 text-sm">
          <button
            type="button"
            className="text-primary underline underline-offset-2"
            onClick={() =>
              navigate({
                to: ROUTES.CLAIM_FLOW_V2_SERVICE_DETAILS,
                params: { serviceId: firstServiceId }
              })
            }
          >
            Open sample service details
          </button>
          <button
            type="button"
            className="text-primary underline underline-offset-2"
            onClick={() =>
              navigate({
                to: ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT_DETAILS,
                params: {
                  serviceId: firstServiceId,
                  agentId: PLACEHOLDER_AGENT_ID
                }
              })
            }
          >
            Open sample agent details drawer
          </button>
          <button
            type="button"
            className="text-primary underline underline-offset-2"
            onClick={() =>
              navigate({
                to: ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT_LOGS,
                params: {
                  serviceId: firstServiceId,
                  agentId: PLACEHOLDER_AGENT_ID
                }
              })
            }
          >
            Open sample agent logs drawer
          </button>
        </div>
      )}
    </div>
  )
}
