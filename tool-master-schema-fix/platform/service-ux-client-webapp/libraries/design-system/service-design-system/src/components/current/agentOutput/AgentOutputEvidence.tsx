import { Stack } from '@/service-design-system/components/current/layout/Stack/Stack'
import { ExternalLink } from '@/service-design-system/components/current/links/ExternalLink/ExternalLink'
import { Headline } from '@/service-design-system/components/current/typography/Headline'
import { Paragraph } from '@/service-design-system/components/current/typography/Paragraph'
import { useAgentOutputTranslations } from '@/service-design-system/lib/translations'
import type { AgentOutputEvidenceItem } from './types'

interface AgentOutputEvidenceProps {
  evidence: AgentOutputEvidenceItem[]
}

function EvidenceCard({ item }: { item: AgentOutputEvidenceItem }) {
  const text = (
    <Paragraph variant="sub-text">
      <strong>{item.source_name}</strong>
      {' - '}
      {item.text}
    </Paragraph>
  )

  const cardClassName =
    'flex items-start justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2.5'

  if (!item.link) {
    return <div className={cardClassName}>{text}</div>
  }

  // Whole card is the external link. ExternalLink's default trailing icon sits
  // as a sibling of the text and is pushed to the right by the card's
  // justify-between layout.
  return (
    <ExternalLink
      href={item.link}
      variant="unstyled"
      aria-label={item.link_label ?? item.source_name}
      className={`${cardClassName} transition-colors data-[hovered]:bg-muted`}
    >
      {text}
    </ExternalLink>
  )
}

/**
 * Renders the "Evidence" section as filled, citeable source cards. When an item
 * has an external link, the entire card is clickable (opens in a new tab).
 */
export function AgentOutputEvidence({ evidence }: AgentOutputEvidenceProps) {
  const { translations } = useAgentOutputTranslations()

  return (
    <Stack spacing={1}>
      <Headline variant="subheading">
        {translations.evidenceTitle ?? 'Evidence'}
      </Headline>

      {evidence.length > 0 ? (
        <Stack spacing={1}>
          {evidence.map(item => (
            <EvidenceCard
              key={`${item.source_name}-${item.text}`}
              item={item}
            />
          ))}
        </Stack>
      ) : (
        <Paragraph variant="sub-text" tone="muted">
          {translations.evidenceEmpty ??
            'No evidence is available for this agent.'}
        </Paragraph>
      )}
    </Stack>
  )
}
