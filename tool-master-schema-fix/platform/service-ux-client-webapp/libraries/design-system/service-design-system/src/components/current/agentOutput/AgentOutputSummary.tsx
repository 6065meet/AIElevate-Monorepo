import { Stack } from '@/service-design-system/components/current/layout/Stack/Stack'
import { Headline } from '@/service-design-system/components/current/typography/Headline'
import { Paragraph } from '@/service-design-system/components/current/typography/Paragraph'
import { useAgentOutputTranslations } from '@/service-design-system/lib/translations'

interface AgentOutputSummaryProps {
  analysis: string
}

/**
 * Renders the "Summary" section of an agent output from the prose analysis.
 */
export function AgentOutputSummary({ analysis }: AgentOutputSummaryProps) {
  const { translations } = useAgentOutputTranslations()
  const hasAnalysis = analysis.trim().length > 0

  return (
    <Stack spacing={1}>
      <Headline variant="subheading">
        {translations.summaryTitle ?? 'Summary'}
      </Headline>

      {hasAnalysis ? (
        <Paragraph variant="body">{analysis}</Paragraph>
      ) : (
        <Paragraph variant="sub-text" tone="muted">
          {translations.summaryEmpty ??
            'No summary is available for this agent.'}
        </Paragraph>
      )}
    </Stack>
  )
}
