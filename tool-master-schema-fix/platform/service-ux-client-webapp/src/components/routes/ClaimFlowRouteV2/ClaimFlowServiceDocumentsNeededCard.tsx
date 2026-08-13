import { Circle } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { ClaimFlowServiceDocumentsNeededCardSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  Card,
  CardContent,
  Grid,
  Paragraph,
  Stack
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'

const TRANS_BASE = 'routes.claimFlow.2.serviceDetails' as const

interface DocumentBulletRowProps {
  id: string
  label: string
}

function DocumentBulletRow({ id, label }: DocumentBulletRowProps) {
  return (
    <Grid
      container
      wrap="nowrap"
      alignItems="center"
      spacing={1}
      fullWidth
      data-testid={ClaimFlowServiceDocumentsNeededCardSelectors.rowBase}
      data-testid-key={id}
    >
      <Grid size="auto">
        <Circle
          aria-hidden
          size={8}
          fill="var(--text-muted)"
          color="var(--text-muted)"
        />
      </Grid>
      <Grid size="grow">
        <Paragraph variant="body">{label}</Paragraph>
      </Grid>
    </Grid>
  )
}

interface ClaimFlowServiceDocumentsNeededCardProps {
  routeStore: ClaimFlowServiceDetailsRouteStore
}

export const ClaimFlowServiceDocumentsNeededCard = observer(
  function ClaimFlowServiceDocumentsNeededCard({
    routeStore
  }: ClaimFlowServiceDocumentsNeededCardProps) {
    const { t } = useTypedI18n()
    const documentationNeededItems = routeStore.documentationNeededItems

    return (
      <Card
        fullWidth
        heading={t(`${TRANS_BASE}.shell.cards.documentsNeeded`)}
        headerBottomSpacing={2}
        testIdKey={ClaimFlowServiceDocumentsNeededCardSelectors.containerKey}
      >
        <CardContent>
          {documentationNeededItems.length === 0 ? (
            <Paragraph variant="body" tone="muted">
              {t(`${TRANS_BASE}.documentsNeeded.emptyState`)}
            </Paragraph>
          ) : (
            <Stack spacing={1}>
              {documentationNeededItems.map(item => (
                <DocumentBulletRow
                  key={item.id}
                  id={item.id}
                  label={item.label}
                />
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    )
  }
)
