import { ROUTES } from '@/src/config/routeConstants'
import type { VersionedIndexGuardConfig } from '@/src/utils/routeVersionGuard'

export const claimFlowVersionConfig: VersionedIndexGuardConfig = {
  defaultVersion: 'release-ux-ai-8166-claimflow-version',
  versions: [
    {
      version: 1,
      accessFlag: 'release-ux-ai-5377-claim-flow',
      to: ROUTES.CLAIM_FLOW_V1_BASE
    },
    {
      version: 2,
      accessFlag: 'release-ux-ai-8166-show-claimflowv-2',
      to: ROUTES.CLAIM_FLOW_V2_BASE
    }
  ]
}
