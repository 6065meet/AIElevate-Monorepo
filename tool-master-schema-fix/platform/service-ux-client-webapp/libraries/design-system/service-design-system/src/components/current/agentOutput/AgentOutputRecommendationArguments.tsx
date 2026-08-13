import { CheckCircle2, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Stack } from '@/service-design-system/components/current/layout/Stack/Stack'
import { Headline } from '@/service-design-system/components/current/typography/Headline'
import { List } from '@/service-design-system/components/current/typography/List'
import { Paragraph } from '@/service-design-system/components/current/typography/Paragraph'
import { useAgentOutputTranslations } from '@/service-design-system/lib/translations'
import type { AgentOutputRecommendationArgumentsData } from './types'

interface ArgumentSideProps {
  heading: ReactNode
  emptyLabel: ReactNode
  items: string[]
  tone: 'for' | 'against'
}

function ArgumentSide({ heading, emptyLabel, items, tone }: ArgumentSideProps) {
  const Icon = tone === 'for' ? CheckCircle2 : XCircle
  const toneClassName = tone === 'for' ? 'text-success' : 'text-destructive'

  return (
    <Stack spacing={0.5}>
      <div
        className={`flex items-center gap-1.5 font-semibold ${toneClassName}`}
      >
        <Icon aria-hidden className="size-4 shrink-0" />
        <span>{heading}</span>
      </div>

      {items.length > 0 ? (
        <List className="space-y-1">
          {items.map(item => (
            <li key={`${tone}-${item}`}>{item}</li>
          ))}
        </List>
      ) : (
        <Paragraph variant="sub-text" tone="muted">
          {emptyLabel}
        </Paragraph>
      )}
    </Stack>
  )
}

interface AgentOutputRecommendationArgumentsProps {
  recommendationArguments: AgentOutputRecommendationArgumentsData
}

/**
 * Renders the "Recommendation Arguments" section as "For" / "Against" lists.
 */
export function AgentOutputRecommendationArguments({
  recommendationArguments
}: AgentOutputRecommendationArgumentsProps) {
  const { translations } = useAgentOutputTranslations()
  const { supports, against } = recommendationArguments
  const isEmpty = supports.length === 0 && against.length === 0

  return (
    <Stack spacing={1}>
      <Headline variant="subheading">
        {translations.recommendationArgumentsTitle ??
          'Recommendation Arguments'}
      </Headline>

      {isEmpty ? (
        <Paragraph variant="sub-text" tone="muted">
          {translations.recommendationArgumentsEmpty ??
            'No recommendation arguments are available for this agent.'}
        </Paragraph>
      ) : (
        <Stack spacing={2}>
          <ArgumentSide
            tone="for"
            heading={translations.forLabel ?? 'For'}
            emptyLabel={
              translations.forEmpty ?? 'No supporting arguments are available.'
            }
            items={supports}
          />
          <ArgumentSide
            tone="against"
            heading={translations.againstLabel ?? 'Against'}
            emptyLabel={
              translations.againstEmpty ??
              'No opposing arguments are available.'
            }
            items={against}
          />
        </Stack>
      )}
    </Stack>
  )
}
