import type { ReactNode } from 'react'
import { DefinitionItem } from '@/service-design-system/components/current/layout/DescriptionList/DefinitionItem'
import { DescriptionList } from '@/service-design-system/components/current/layout/DescriptionList/DescriptionList'
import { Stack } from '@/service-design-system/components/current/layout/Stack/Stack'
import { ExternalLink } from '@/service-design-system/components/current/links/ExternalLink/ExternalLink'
import {
  DisplayValue,
  EMPTY_VALUE_DISPLAY
} from '@/service-design-system/components/current/misc/DisplayValue/DisplayValue'
import {
  BasicTag,
  type BasicTagVariant
} from '@/service-design-system/components/current/tags/BasicTag/BasicTag'
import { BasicTagGroup } from '@/service-design-system/components/current/tags/BasicTagGroup/BasicTagGroup'
import { BasicTagLink } from '@/service-design-system/components/current/tags/BasicTagLink/BasicTagLink'
import {
  DenialCodeLink,
  DenialCodes
} from '@/service-design-system/components/current/tags/DenialCodes/DenialCodes'
import { Headline } from '@/service-design-system/components/current/typography/Headline'
import { Paragraph } from '@/service-design-system/components/current/typography/Paragraph'
import { useAgentOutputTranslations } from '@/service-design-system/lib/translations'
import type { AgentOutputDetailRow } from './types'

/**
 * Maps a free-form row status string to a color-coded chip variant
 * (red for denial/negative, amber for informational, green for positive).
 */
function statusToVariant(status: string): BasicTagVariant {
  const normalized = status.toLowerCase()

  if (
    /deni|exclud|unsupport|not[\s_-]?support|mismatch|insufficient|missing|fail|error|risk|invalid|reject/.test(
      normalized
    )
  ) {
    return 'error'
  }
  if (
    /info|warn|pending|review|partial|uncertain|unclear|caution|flag/.test(
      normalized
    )
  ) {
    return 'yellow'
  }
  if (
    /support|success|\bmet\b|sufficient|covered|approv|valid|eligible/.test(
      normalized
    )
  ) {
    return 'success'
  }

  return 'muted'
}

/** Detail-row labels whose value is a denial code rendered via DenialCodes. */
const DENIAL_CODE_LABELS = new Set(['CARC', 'RARC'])

function isDenialCodeRow(row: AgentOutputDetailRow): boolean {
  return DENIAL_CODE_LABELS.has(row.label.trim().toUpperCase())
}

function renderRowDetails(row: AgentOutputDetailRow): ReactNode {
  if (row.status) {
    const label = row.value || EMPTY_VALUE_DISPLAY
    // Resolved here (where `row.status` is narrowed) so the BasicTagGroup render
    // callback below — which loses the narrowing — can reuse it.
    const statusVariant = statusToVariant(row.status)

    // Denial code (CARC/RARC): rendered with the design-system code → colour
    // mapping. When the row links out, DenialCodeLink makes the whole tag the
    // external link (icon inside the tag); otherwise DenialCodes renders the
    // tab-accessible tag.
    if (isDenialCodeRow(row)) {
      return row.link ? (
        <DenialCodeLink code={label} href={row.link} isExternal />
      ) : (
        <DenialCodes items={[{ code: label }]} aria-label={row.label} />
      )
    }

    // Non-denial status row with a link: a status tag that is itself the link
    // (icon inside the tag).
    if (row.link) {
      return (
        <BasicTagLink
          href={row.link}
          isExternal
          variant={statusVariant}
          size="micro"
          aria-label={row.link_label ?? row.value ?? row.link}
        >
          {label}
        </BasicTagLink>
      )
    }

    // Other status rows: a tab-accessible status chip. BasicTag keeps the design
    // system's default (interactive / focusable), which requires it to live
    // inside a collection — so wrap the single tag in a BasicTagGroup.
    return (
      <BasicTagGroup items={[{ id: label }]} aria-label={row.label}>
        {item => (
          <BasicTag key={item.id} variant={statusVariant} size="micro">
            {label}
          </BasicTag>
        )}
      </BasicTagGroup>
    )
  }

  // Link only (no status): a labeled external link. `inline-link` keeps the
  // link styling without the default button padding, so it sits flush in the
  // table cell; the `text` subvariant keeps the standard link colour (rather than
  // inline-link's primary/brand colour).
  if (row.link) {
    return (
      <ExternalLink
        href={row.link}
        variant="inline-link"
        subVariant="text"
        label={row.link_label ?? row.value ?? undefined}
        useHrefAsLabelIfNotSupplied={false}
        aria-label={row.link_label ?? row.value ?? row.link}
      />
    )
  }

  // Neither status nor link: render the plain value.
  return <DisplayValue value={row.value} fallback={EMPTY_VALUE_DISPLAY} />
}

interface AgentOutputDetailsTableProps {
  details: AgentOutputDetailRow[]
}

/**
 * Renders the "Details" section as a bordered label/value table with a
 * tinted label column, matching the agent-drawer design.
 */
export function AgentOutputDetailsTable({
  details
}: AgentOutputDetailsTableProps) {
  const { translations } = useAgentOutputTranslations()

  return (
    <Stack spacing={1}>
      <Headline variant="subheading">
        {translations.detailsTitle ?? 'Details'}
      </Headline>

      {details.length > 0 ? (
        <DescriptionList
          variant="vertical"
          showLabels={false}
          termSizing="compact"
          isBordered
          isRounded
          borderTone="subtle"
        >
          {details.map(row => (
            <DefinitionItem
              key={`${row.label}-${row.value}`}
              term={row.label}
              details={renderRowDetails(row)}
              termSurface="muted"
            />
          ))}
        </DescriptionList>
      ) : (
        <Paragraph variant="sub-text" tone="muted">
          {translations.detailsEmpty ??
            'No details are available for this agent.'}
        </Paragraph>
      )}
    </Stack>
  )
}
