import { observer } from 'mobx-react-lite'
import {
  Card,
  CardContent,
  ClinicalAgentTile,
  ContractAgentTile,
  Grid,
  PolicyAgentTile,
  Stack
} from '@/service-design-system'
import { ClaimFlowRecoveryTimelineCard } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowRecoveryTimeline'
import { ClaimFlowServiceAmountsCard } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceAmountsCard'
import { ClaimFlowServiceAppealComparisonCard } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceAppealComparisonCard'
import { ClaimFlowServiceDocumentsNeededCard } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceDocumentsNeededCard'
import { ClaimFlowServiceOverviewCard } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceOverviewCard'
import { ClaimFlowServiceRecommendedActionsCard } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceRecommendedActionsCard'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'

const TRANS_BASE = 'routes.claimFlow.2.serviceDetails'

interface ClaimFlowServiceDetailsCardsShellProps {
  routeStore: ClaimFlowServiceDetailsRouteStore
}

/**
 * Layout shell for the service details page while individual cards are still being implemented.
 * Wrapped in observer so MobX-tracked properties (e.g. routeStore.timeline) trigger re-renders
 * when they change asynchronously after the initial mount.
 */
export const ClaimFlowServiceDetailsCardsShell = observer(
  function ClaimFlowServiceDetailsCardsShell({
    routeStore
  }: ClaimFlowServiceDetailsCardsShellProps) {
    const { t } = useTypedI18n()
    const { rbacStore } = useStores()

    return (
      <Grid container columnSpacing={3} rowSpacing={3} alignItems="stretch">
        <Grid size={{ xs: 12, lg: 4 }} fullWidth>
          <ClaimFlowServiceRecommendedActionsCard routeStore={routeStore} />
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }} fullWidth>
          <Stack spacing={3}>
            <ClaimFlowRecoveryTimelineCard
              timeline={routeStore.timeline}
              timelineLoader={routeStore.timelineLoader}
            />

            <ClaimFlowServiceOverviewCard routeStore={routeStore} />

            <ClaimFlowServiceAmountsCard routeStore={routeStore} />

            <ClaimFlowServiceAppealComparisonCard routeStore={routeStore} />

            <ClaimFlowServiceDocumentsNeededCard routeStore={routeStore} />

            {rbacStore.userCan('VIEW_SERVICE_AGENT_DRAWER') && (
              <Card
                fullWidth
                heading={t(`${TRANS_BASE}.shell.cards.agentFindings`)}
                headerBottomSpacing={1}
              >
                <CardContent>
                  <Grid
                    container
                    columnSpacing={2}
                    rowSpacing={2}
                    alignItems="flex-start"
                  >
                    <Grid size="auto">
                      <ClinicalAgentTile
                        description={t(
                          `${TRANS_BASE}.agents.clinical.subtitle`
                        )}
                        onClick={() => {
                          routeStore.navigateToAgent('clinical')
                        }}
                      />
                    </Grid>

                    <Grid size="auto">
                      <PolicyAgentTile
                        description={t(`${TRANS_BASE}.agents.policy.subtitle`)}
                        onClick={() => {
                          routeStore.navigateToAgent('policy')
                        }}
                      />
                    </Grid>

                    <Grid size="auto">
                      <ContractAgentTile
                        description={t(
                          `${TRANS_BASE}.agents.contract.subtitle`
                        )}
                        onClick={() => {
                          routeStore.navigateToAgent('contract')
                        }}
                      />
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            )}
          </Stack>
        </Grid>
      </Grid>
    )
  }
)
