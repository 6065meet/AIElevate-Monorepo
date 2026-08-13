import { useNavigate } from '@tanstack/react-router'
import { ROUTES } from '@/src/config/routeConstants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.claimFlow.2.tabs.encounters' as const
const EXAMPLE_ENCOUNTER_ID = 'ENC-PLACEHOLDER'
const EXAMPLE_CLAIM_ID = 'EE76DJ0BCOZmQ5TKq3QS'

export default function ClaimFlowEncountersTab() {
  const { t } = useTypedI18n()
  const navigate = useNavigate()

  return (
    <div className="space-y-3">
      <p>{t(`${TRANS_BASE}.placeholder`)}</p>
      <div className="flex flex-wrap gap-4 text-sm">
        <button
          type="button"
          className="text-primary underline underline-offset-2"
          onClick={() =>
            navigate({
              to: ROUTES.CLAIM_FLOW_V2_ENCOUNTER_DETAILS,
              params: { encounterId: EXAMPLE_ENCOUNTER_ID }
            })
          }
        >
          Open sample encounter details
        </button>
        <button
          type="button"
          className="text-primary underline underline-offset-2"
          onClick={() =>
            navigate({
              to: ROUTES.CLAIM_FLOW_V2_CLAIM_DETAILS,
              params: { claimId: EXAMPLE_CLAIM_ID }
            })
          }
        >
          Open sample claim from encounter
        </button>
      </div>
    </div>
  )
}
