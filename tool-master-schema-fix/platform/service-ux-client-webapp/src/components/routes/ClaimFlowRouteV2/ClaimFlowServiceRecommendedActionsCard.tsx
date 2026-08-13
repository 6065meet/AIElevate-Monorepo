import { Percent } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import { ClaimFlowServiceRecommendedActionsCardSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  BasicTag,
  BasicTagGroup,
  Card,
  CardContent,
  CardHeader,
  Divider,
  FeedbackMechanism,
  Grid,
  Headline,
  Paragraph,
  Stack,
  StyledIcon
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'
import {
  CLAIM_FLOW_MARKDOWN_ALLOWED_ELEMENTS,
  CLAIM_FLOW_MARKDOWN_UNWRAP_DISALLOWED,
  createClaimFlowMarkdownComponents
} from './claimFlowMarkdown'

const CLAIM_DETAILS_TRANS_BASE =
  'routes.claimFlow.2.claimDetails.cards' as const
const SHELL_TRANS_BASE =
  'routes.claimFlow.2.serviceDetails.shell.cards' as const

const recommendationMarkdownComponents = createClaimFlowMarkdownComponents(
  'sub-text',
  'default'
)

interface ClaimFlowServiceRecommendedActionsCardProps {
  routeStore: ClaimFlowServiceDetailsRouteStore
}

export const ClaimFlowServiceRecommendedActionsCard = observer(
  function ClaimFlowServiceRecommendedActionsCard({
    routeStore
  }: ClaimFlowServiceRecommendedActionsCardProps) {
    const { t } = useTypedI18n()
    const confidenceScore = routeStore.recommendedActionsConfidenceScore
    const confidenceLabel =
      confidenceScore === null
        ? null
        : t(`${CLAIM_DETAILS_TRANS_BASE}.confidenceLabel`, {
            confidenceScore
          })

    const handleRecommendationFeedbackSubmit = (feedback: {
      thumbs: 'up' | 'down'
      text: string
    }) => {
      void routeStore.recommendationFeedback.submit(feedback)
    }

    return (
      <Card
        fullWidth
        variant="success"
        testIdKey={ClaimFlowServiceRecommendedActionsCardSelectors.containerKey}
      >
        <CardHeader>
          <Stack spacing={2}>
            <Grid container wrap={false} alignItems="center" columnSpacing={2}>
              <Grid size="auto">
                <StyledIcon
                  testIdKey={
                    ClaimFlowServiceRecommendedActionsCardSelectors.titleIconKey
                  }
                  variant="outline"
                  size="tiny"
                  color="success"
                >
                  <Percent aria-hidden />
                </StyledIcon>
              </Grid>

              <Grid size="grow">
                <Headline variant="cardTitle">
                  {t(`${SHELL_TRANS_BASE}.recommendedActions`)}
                </Headline>
              </Grid>
            </Grid>

            {confidenceLabel && (
              <BasicTagGroup
                items={[
                  {
                    id: 'service-recommendation-confidence',
                    label: confidenceLabel
                  }
                ]}
                aria-label={confidenceLabel}
              >
                {item => (
                  <BasicTag
                    key={item.id}
                    textValue={item.label}
                    size="micro"
                    shape="pill"
                    variant="success"
                  >
                    {item.label}
                  </BasicTag>
                )}
              </BasicTagGroup>
            )}
          </Stack>
        </CardHeader>

        <CardContent>
          <Stack spacing={2}>
            {routeStore.recommendedActions.length === 0 ? (
              <Paragraph variant="sub-text" tone="muted">
                {t(`${CLAIM_DETAILS_TRANS_BASE}.noRecommendedActionsDenied`)}
              </Paragraph>
            ) : (
              <Stack spacing={2}>
                {routeStore.recommendedActions.map(action => (
                  <ReactMarkdown
                    key={action.id}
                    allowedElements={CLAIM_FLOW_MARKDOWN_ALLOWED_ELEMENTS}
                    unwrapDisallowed={CLAIM_FLOW_MARKDOWN_UNWRAP_DISALLOWED}
                    remarkPlugins={[remarkBreaks]}
                    components={recommendationMarkdownComponents}
                  >
                    {action.markdown}
                  </ReactMarkdown>
                ))}
              </Stack>
            )}

            {routeStore.recommendedActionsDeadline && (
              <Paragraph variant="sub-text" tone="foreground">
                {routeStore.recommendedActionsDeadline}
              </Paragraph>
            )}

            {routeStore.isRecommendationFeedbackAvailable && (
              <>
                <Divider />

                <FeedbackMechanism
                  onSubmit={handleRecommendationFeedbackSubmit}
                  submissionState={
                    routeStore.recommendationFeedback.submissionState
                  }
                  successMessage={
                    routeStore.recommendationFeedback.successMessage ??
                    undefined
                  }
                  onDismissResult={() => {
                    routeStore.recommendationFeedback.dismiss()
                  }}
                />
              </>
            )}
          </Stack>
        </CardContent>
      </Card>
    )
  }
)
