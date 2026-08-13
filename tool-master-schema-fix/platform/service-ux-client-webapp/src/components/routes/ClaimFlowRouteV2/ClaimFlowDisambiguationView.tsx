import { type ReactNode, useState } from 'react'
import {
  Button,
  Card,
  CardContent,
  DefinitionItem,
  DescriptionList,
  Heading,
  Paragraph,
  Stack
} from '@/service-design-system'

/**
 * How many candidate cards to render initially, and how many more each "Load
 * more" press reveals. Cross-org duplicates are normally a handful, so the
 * button only appears in the rare pathological case of many matches.
 */
const DISAMBIGUATION_PAGE_SIZE = 10

export type ClaimFlowDisambiguationRow = {
  label: string
  value: ReactNode
}

export type ClaimFlowDisambiguationCandidate = {
  /** Organization id used to drill into the specific record (via `?orgId=`). */
  organizationId: string
  /** Card heading — the organization name (falls back to the id). */
  heading: string
  rows: ClaimFlowDisambiguationRow[]
}

interface ClaimFlowDisambiguationViewProps {
  title: string
  description: string
  selectLabel: string
  /** Label for the button that reveals more candidates when the list is long. */
  loadMoreLabel: string
  candidates: ClaimFlowDisambiguationCandidate[]
  /** Invoked with the chosen organization id; the route sets `?orgId=` from it. */
  onSelect: (organizationId: string) => void
}

/**
 * Presentational disambiguation screen shown when a business id (encounter or
 * service) matched records in more than one organization. Lists the candidates
 * with distinguishing details so the user can pick the right organization; the
 * choice sets the bookmarkable `orgId` route param to narrow to a single record.
 */
export function ClaimFlowDisambiguationView({
  title,
  description,
  selectLabel,
  loadMoreLabel,
  candidates,
  onSelect
}: ClaimFlowDisambiguationViewProps) {
  const [visibleCount, setVisibleCount] = useState(DISAMBIGUATION_PAGE_SIZE)
  const visibleCandidates = candidates.slice(0, visibleCount)
  const hasMore = candidates.length > visibleCount

  return (
    <Stack spacing={3} data-component-name="ClaimFlowDisambiguationView">
      <Stack spacing={1}>
        <Heading level={2}>{title}</Heading>
        <Paragraph>{description}</Paragraph>
      </Stack>

      <Stack spacing={2}>
        {visibleCandidates.map(candidate => (
          <Card key={candidate.organizationId} heading={candidate.heading}>
            <CardContent>
              <Stack spacing={2}>
                <DescriptionList
                  variant="vertical"
                  verticalOverflowBehavior="stack"
                  termSizing="content"
                  size="xxs"
                  showLabels={false}
                >
                  {candidate.rows.map(row => (
                    <DefinitionItem
                      key={row.label}
                      term={row.label}
                      details={row.value}
                      detailsAlign="end"
                    />
                  ))}
                </DescriptionList>

                <Button
                  variant="default"
                  onPress={() => onSelect(candidate.organizationId)}
                >
                  {selectLabel}
                </Button>
              </Stack>
            </CardContent>
          </Card>
        ))}

        {hasMore ? (
          <Button
            variant="ghost"
            onPress={() =>
              setVisibleCount(count => count + DISAMBIGUATION_PAGE_SIZE)
            }
          >
            {loadMoreLabel}
          </Button>
        ) : null}
      </Stack>
    </Stack>
  )
}
