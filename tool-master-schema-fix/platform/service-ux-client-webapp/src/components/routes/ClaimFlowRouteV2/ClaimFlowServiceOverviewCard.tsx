import { observer } from 'mobx-react-lite'
import { ClaimFlowServiceOverviewCardSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  Card,
  CardContent,
  DenialCodes,
  Paragraph
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'

const TRANS_BASE = 'routes.claimFlow.2.serviceDetails.overview' as const

interface ClaimFlowServiceOverviewCardProps {
  routeStore: ClaimFlowServiceDetailsRouteStore
}

export const ClaimFlowServiceOverviewCard = observer(
  function ClaimFlowServiceOverviewCard({
    routeStore
  }: ClaimFlowServiceOverviewCardProps) {
    const { t } = useTypedI18n()
    const issueItems = routeStore.overviewCardIssueItems

    return (
      <Card
        fullWidth
        fullHeight
        heading={routeStore.serviceHeadline}
        headerBottomSpacing={1}
        testIdKey={ClaimFlowServiceOverviewCardSelectors.containerKey}
      >
        <CardContent>
          {issueItems.length === 0 ? (
            <Paragraph variant="body" tone="muted">
              {t(`${TRANS_BASE}.emptyState`)}
            </Paragraph>
          ) : (
            // Static DenialCodes renders a `code | description` grid
            // (grid-cols-[max-content_1fr]) so every description aligns regardless
            // of code/count width, with the shared CO/M → colour mapping and the
            // grouped "(n)" count.
            <DenialCodes
              isInteractive={false}
              items={issueItems}
              aria-label={t(`${TRANS_BASE}.issuesAriaLabel`)}
            />
          )}
        </CardContent>
      </Card>
    )
  }
)
