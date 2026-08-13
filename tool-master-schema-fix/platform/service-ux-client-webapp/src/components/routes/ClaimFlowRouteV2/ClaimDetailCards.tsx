import { FilePenLine, LightbulbIcon, Percent } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import { ClaimFlowClaimDetailCardsSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import {
  ActionCard,
  BasicTag,
  BasicTagGroup,
  Card,
  CardContent,
  CardHeader,
  Grid,
  Headline,
  Paragraph,
  Stack,
  StyledIcon,
  spacing,
  Text
} from '@/service-design-system'
import {
  CONTEXT_HELP_POSITION_TARGET_PROPS,
  ContextHelp
} from '@/src/components/ui/ContextHelp'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { formatDateOrNull } from '@/src/libs/helpers/dates'
import type {
  ClaimDetailActionPath,
  ClaimDetailRecommendedAction
} from '@/src/stores/ClaimFlowClaimDetailsRouteStore'
import { useSummaryCardHeight } from './ClaimDetailCards.useSummaryCardHeight'
import {
  CLAIM_FLOW_MARKDOWN_ALLOWED_ELEMENTS,
  CLAIM_FLOW_MARKDOWN_UNWRAP_DISALLOWED,
  createClaimFlowMarkdownComponents
} from './claimFlowMarkdown'

const CONFIDENCE_SUCCESS_THRESHOLD = 80
const VISIBLE_RECOMMENDED_ACTIONS = 3
const RECOMMENDED_ACTION_CARD_MEDIUM_HEIGHT = 7
const RECOMMENDED_ACTION_LIST_SPACING = 1
const CARD_CONTENT_BOTTOM_PADDING = 2
const TRANS_BASE = 'routes.claimFlow.2.claimDetails.cards' as const
const CLAIM_REVIEW_SUMMARY_TRANS_BASE =
  `${TRANS_BASE}.claimReviewSummary` as const

/**
 * Fixed height for the Recommended Actions card content area, calculated to always
 * occupy exactly 3 action-card rows. This ensures the layout stays consistent and
 * prevents the left-column Summary card from jumping in height when fewer than 3
 * actions are present, while also capping overflow scrolling at 3 rows.
 */
const RECOMMENDED_ACTIONS_FIXED_HEIGHT = spacing(
  VISIBLE_RECOMMENDED_ACTIONS * RECOMMENDED_ACTION_CARD_MEDIUM_HEIGHT +
    (VISIBLE_RECOMMENDED_ACTIONS - 1) * RECOMMENDED_ACTION_LIST_SPACING +
    CARD_CONTENT_BOTTOM_PADDING
)

interface ClaimDetailCardsProps {
  denialReasoning: string | null
  claimReviewLastUpdatedAt: Date | null
  isClaimDenied: boolean
  isClaimFullyPaid: boolean
  confidenceScore: number
  recommendedActions: ClaimDetailRecommendedAction[]
  onActionClick?: (serviceId: string) => void
}

function getActionIcon(actionPath: ClaimDetailActionPath) {
  if (actionPath === 'appeal_admin') {
    return <Percent aria-hidden />
  }

  if (actionPath === 'corrected_claim') {
    return <FilePenLine aria-hidden />
  }

  return <LightbulbIcon aria-hidden />
}

function formatRecommendedActionTitle(title: string): string {
  const trimmedTitle = title.trim()

  if (!trimmedTitle) {
    return ''
  }

  return /[.!?]$/.test(trimmedTitle) ? trimmedTitle : `${trimmedTitle}.`
}

function getRecommendedActionTooltipTestIdKey(actionId: string): string {
  return formatTestIdKey(
    ClaimFlowClaimDetailCardsSelectors.recommendedActionTooltipKeyFormat,
    { actionId }
  )
}

function renderRecommendedActionText(
  action: Pick<ClaimDetailRecommendedAction, 'title' | 'description'>
) {
  return (
    <>
      <Text component="span" variant="strong">
        {formatRecommendedActionTitle(action.title)}
      </Text>
      {action.description ? ` ${action.description}` : null}
    </>
  )
}

const claimSummaryMarkdownComponents =
  createClaimFlowMarkdownComponents('sub-text')

export function ClaimDetailCards({
  denialReasoning,
  claimReviewLastUpdatedAt,
  isClaimDenied,
  isClaimFullyPaid,
  confidenceScore,
  recommendedActions,
  onActionClick
}: ClaimDetailCardsProps) {
  const { t } = useTypedI18n()
  const { recommendedActionsCardRef, summaryCardHeight } =
    useSummaryCardHeight()
  const isHighConfidence = confidenceScore >= CONFIDENCE_SUCCESS_THRESHOLD
  const confidenceLabel = t(`${TRANS_BASE}.confidenceLabel`, {
    confidenceScore
  })

  const claimSummaryTitle =
    isClaimDenied || isClaimFullyPaid
      ? t(`${TRANS_BASE}.denialReasoningTitle`)
      : t(`${TRANS_BASE}.claimReviewSummaryTitle`)

  const denialDetailsUnavailableLabel = isClaimFullyPaid
    ? t(`${TRANS_BASE}.denialDetailsUnavailablePaid`)
    : t(`${TRANS_BASE}.denialDetailsUnavailable`)

  const noRecommendedActionsLabel = isClaimFullyPaid
    ? t(`${TRANS_BASE}.noRecommendedActionsPaid`)
    : isClaimDenied
      ? t(`${TRANS_BASE}.noRecommendedActionsDenied`)
      : t(`${TRANS_BASE}.noRecommendedActionsApproved`)

  const claimReviewLastUpdatedLabel = formatDateOrNull(claimReviewLastUpdatedAt)

  return (
    <Grid container alignItems="stretch" fullWidth>
      <Grid size={{ xs: 12, md: 'grow' }}>
        <Card
          heading={claimSummaryTitle}
          fullWidth
          layout="column"
          style={
            summaryCardHeight === undefined
              ? undefined
              : { height: `${summaryCardHeight}px` }
          }
          testIdKey={ClaimFlowClaimDetailCardsSelectors.summaryCardKey}
        >
          <CardContent grow overflowY="auto">
            {denialReasoning === null ? (
              <Paragraph
                variant="sub-text"
                tone="default"
                testIdKey={
                  ClaimFlowClaimDetailCardsSelectors.summaryCardEmptyStateKey
                }
              >
                {denialDetailsUnavailableLabel}
              </Paragraph>
            ) : (
              <ReactMarkdown
                allowedElements={CLAIM_FLOW_MARKDOWN_ALLOWED_ELEMENTS}
                unwrapDisallowed={CLAIM_FLOW_MARKDOWN_UNWRAP_DISALLOWED}
                remarkPlugins={[remarkBreaks]}
                components={claimSummaryMarkdownComponents}
              >
                {!isClaimDenied && claimReviewLastUpdatedLabel
                  ? `${denialReasoning}\n- ${t(
                      `${CLAIM_REVIEW_SUMMARY_TRANS_BASE}.lastAdjudicationUpdate`,
                      { date: claimReviewLastUpdatedLabel }
                    )}`
                  : denialReasoning}
              </ReactMarkdown>
            )}
          </CardContent>
        </Card>
      </Grid>

      <Grid size={{ xs: 12, md: 'grow' }}>
        <Card
          ref={recommendedActionsCardRef}
          fullWidth
          layout="column"
          testIdKey={
            ClaimFlowClaimDetailCardsSelectors.recommendedActionsCardKey
          }
        >
          <CardHeader>
            <Grid container alignItems="center" justifyContent="space-between">
              <Grid size="auto">
                <Headline variant="cardTitle">
                  {t(`${TRANS_BASE}.recommendedActionsTitle`)}
                </Headline>
              </Grid>

              {isClaimFullyPaid ? null : (
                <Grid size="auto">
                  <BasicTagGroup
                    items={[{ id: 'confidence', label: confidenceLabel }]}
                    aria-label={confidenceLabel}
                  >
                    {item => (
                      <BasicTag
                        key={item.id}
                        textValue={item.label}
                        size="micro"
                        shape="pill"
                        variant={isHighConfidence ? 'success' : 'outline'}
                      >
                        {item.label}
                      </BasicTag>
                    )}
                  </BasicTagGroup>
                </Grid>
              )}
            </Grid>
          </CardHeader>

          <CardContent
            grow
            overflowY="auto"
            style={{
              minHeight: RECOMMENDED_ACTIONS_FIXED_HEIGHT,
              maxHeight: RECOMMENDED_ACTIONS_FIXED_HEIGHT
            }}
          >
            {recommendedActions.length === 0 ? (
              <Paragraph
                variant="sub-text"
                tone="default"
                testIdKey={
                  ClaimFlowClaimDetailCardsSelectors.recommendedActionsEmptyStateKey
                }
              >
                {noRecommendedActionsLabel}
              </Paragraph>
            ) : (
              <Stack spacing={RECOMMENDED_ACTION_LIST_SPACING}>
                {recommendedActions.map(action => (
                  <ContextHelp
                    key={action.id}
                    triggerComponent="div"
                    testIdKey={getRecommendedActionTooltipTestIdKey(action.id)}
                    content={
                      <Text component="div" variant="sub-text">
                        {renderRecommendedActionText(action)}
                      </Text>
                    }
                  >
                    {/* Keep the ActionCard button as the only interactive element for the row. */}
                    <ActionCard
                      tone={action.tone}
                      surfaceStyle="outline"
                      height="medium"
                      padding="compact"
                      testIdKey={formatTestIdKey(
                        ClaimFlowClaimDetailCardsSelectors.recommendedActionRowKeyFormat,
                        { actionId: action.id }
                      )}
                      leading={
                        <StyledIcon
                          variant="outline"
                          size="small"
                          color={
                            action.tone === 'positive' ? 'success' : 'mono'
                          }
                        >
                          {getActionIcon(action.actionPath)}
                        </StyledIcon>
                      }
                      showTrailingIndicator={Boolean(onActionClick)}
                      isDisabled={!onActionClick}
                      onClick={
                        onActionClick
                          ? () => {
                              onActionClick(action.serviceId)
                            }
                          : undefined
                      }
                    >
                      <Paragraph
                        {...CONTEXT_HELP_POSITION_TARGET_PROPS}
                        component="span"
                        variant="sub-text"
                        tone="default"
                        clampLines={2}
                      >
                        {renderRecommendedActionText(action)}
                      </Paragraph>
                    </ActionCard>
                  </ContextHelp>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  )
}
