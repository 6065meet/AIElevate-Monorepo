import { Stack } from '@/service-design-system/components/current/layout/Stack/Stack'
import { AgentOutputDetailsTable } from './AgentOutputDetailsTable'
import { AgentOutputEvidence } from './AgentOutputEvidence'
import { AgentOutputRecommendationArguments } from './AgentOutputRecommendationArguments'
import { AgentOutputSummary } from './AgentOutputSummary'
import type { AgentOutputData } from './types'

interface AgentOutputDetailProps {
  output: AgentOutputData
}

/**
 * Shared, data-driven detail template for a single (present) agent output.
 *
 * Renders the four sections in order — Summary, Details, Recommendation
 * Arguments, Evidence — each with its own empty state. This component does
 * NOT guard against an undefined output; callers must only render it when an
 * output is present. Confidence is intentionally not rendered.
 */
export function AgentOutputDetail({ output }: AgentOutputDetailProps) {
  return (
    <Stack spacing={3}>
      <AgentOutputSummary analysis={output.analysis} />
      <AgentOutputDetailsTable details={output.details} />
      <AgentOutputRecommendationArguments
        recommendationArguments={output.recommendation_arguments}
      />
      <AgentOutputEvidence evidence={output.evidence} />
    </Stack>
  )
}
