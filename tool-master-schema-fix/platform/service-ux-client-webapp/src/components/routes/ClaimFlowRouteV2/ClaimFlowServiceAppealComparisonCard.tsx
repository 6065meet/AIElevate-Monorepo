import { observer } from 'mobx-react-lite'
import { ClaimFlowServiceAppealComparisonCardSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import {
  Card,
  CardContent,
  Cell,
  Column,
  Grid,
  Paragraph,
  Stack
} from '@/service-design-system'
import {
  ComparisonTable,
  ComparisonTableBody,
  ComparisonTableHeader,
  ComparisonTableRow
} from '@/src/components/ui/ComparisonTable'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  ClaimFlowServiceAppealComparisonCategory,
  ClaimFlowServiceAppealComparisonRow,
  ClaimFlowServiceAppealComparisonValueItem,
  ClaimFlowServiceDetailsRouteStore
} from '@/src/stores/ClaimFlowServiceDetailsRouteStore'

const SHELL_TRANS_BASE =
  'routes.claimFlow.2.serviceDetails.shell.cards' as const
const TRANS_BASE = 'routes.claimFlow.2.serviceDetails.appealComparison' as const

const CATEGORY_TRANSLATION_KEY: Record<
  ClaimFlowServiceAppealComparisonCategory,
  'procedure' | 'diagnosis'
> = {
  procedure: 'procedure',
  diagnosis: 'diagnosis'
}

type AppealComparisonValuePrimaryVariant = 'body' | 'sub-text'

interface AppealComparisonValueListProps {
  items: ClaimFlowServiceAppealComparisonValueItem[]
  emptyLabel: string
  primaryVariant?: AppealComparisonValuePrimaryVariant
}

function AppealComparisonValueList({
  items,
  emptyLabel,
  primaryVariant = 'body'
}: AppealComparisonValueListProps) {
  return (
    <Stack spacing={1}>
      {items.length === 0 ? (
        <Paragraph variant="sub-text" tone="muted">
          {emptyLabel}
        </Paragraph>
      ) : (
        <Stack spacing={1}>
          {items.map(item =>
            item.secondary ? (
              <Grid
                key={item.id}
                container
                wrap="nowrap"
                columnSpacing={1}
                alignItems="baseline"
                fullWidth
              >
                <Grid size="auto">
                  <Paragraph variant={primaryVariant} tone="foreground">
                    {item.primary}
                  </Paragraph>
                </Grid>

                <Grid size="grow">
                  <Paragraph variant="sub-text" tone="muted">
                    {item.secondary}
                  </Paragraph>
                </Grid>
              </Grid>
            ) : (
              <Paragraph
                key={item.id}
                variant={primaryVariant}
                tone="foreground"
              >
                {item.primary}
              </Paragraph>
            )
          )}
        </Stack>
      )}
    </Stack>
  )
}

function AppealComparisonRow({
  row,
  emptyLabel,
  categoryLabel
}: {
  row: ClaimFlowServiceAppealComparisonRow
  emptyLabel: string
  categoryLabel: string
}) {
  return (
    <ComparisonTableRow
      testIdKey={formatTestIdKey(
        ClaimFlowServiceAppealComparisonCardSelectors.rowKeyFormat,
        { category: row.category }
      )}
    >
      <Column isColumnHeader={false} isRowHeader>
        {categoryLabel}
      </Column>

      <Cell>
        <AppealComparisonValueList
          items={row.thisClaimValues}
          emptyLabel={emptyLabel}
        />
      </Cell>

      <Cell
        tone={row.recommendationTone === 'positive' ? 'positive' : undefined}
        toneIntensity="extra-light"
      >
        <AppealComparisonValueList
          items={row.recommendationValues}
          emptyLabel={emptyLabel}
          primaryVariant="sub-text"
        />
      </Cell>
    </ComparisonTableRow>
  )
}

interface ClaimFlowServiceAppealComparisonCardProps {
  routeStore: ClaimFlowServiceDetailsRouteStore
}

export const ClaimFlowServiceAppealComparisonCard = observer(
  function ClaimFlowServiceAppealComparisonCard({
    routeStore
  }: ClaimFlowServiceAppealComparisonCardProps) {
    const { t } = useTypedI18n()
    const rows = routeStore.appealComparisonRows
    const categoryHeader = t(`${TRANS_BASE}.headers.category`)
    const thisClaimHeader = t(`${TRANS_BASE}.headers.thisClaim`)
    const recommendationHeader = t(`${TRANS_BASE}.headers.recommendation`)
    const emptyLabel = t(`${TRANS_BASE}.emptyCell`)

    return (
      <Card
        fullWidth
        heading={t(`${SHELL_TRANS_BASE}.appealComparison`)}
        headerBottomSpacing={1}
        testIdKey={ClaimFlowServiceAppealComparisonCardSelectors.containerKey}
      >
        <CardContent>
          {rows.length === 0 ? (
            <Paragraph variant="body" tone="muted">
              {t(`${TRANS_BASE}.emptyState`)}
            </Paragraph>
          ) : (
            <ComparisonTable>
              <ComparisonTableHeader>
                <Column width={{ md: '10rem' }}>{categoryHeader}</Column>
                <Column>{thisClaimHeader}</Column>
                <Column>{recommendationHeader}</Column>
              </ComparisonTableHeader>

              <ComparisonTableBody>
                {rows.map(row => (
                  <AppealComparisonRow
                    key={row.id}
                    row={row}
                    categoryLabel={t(
                      `${TRANS_BASE}.rows.${CATEGORY_TRANSLATION_KEY[row.category]}`
                    )}
                    emptyLabel={emptyLabel}
                  />
                ))}
              </ComparisonTableBody>
            </ComparisonTable>
          )}
        </CardContent>
      </Card>
    )
  }
)
