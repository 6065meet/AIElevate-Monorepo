import { Grid, Skeleton, Stack } from '@/service-design-system'

const CHART_HEIGHT = 240

/**
 * Loading skeleton for the Recovery Timeline card chart area.
 *
 * Mirrors the layout of the populated card (summary row + chart) so the
 * page does not reflow once data arrives. Rendered inside the existing
 * Card chrome, so this component contains only the body placeholders.
 */
export function ClaimFlowRecoveryTimelineCardSkeleton() {
  return (
    <Stack spacing={2}>
      <Grid container columnSpacing={2} justifyContent="space-between">
        {Array.from({ length: 3 }, (_, index) => index).map(index => (
          <Grid key={`recovery-timeline-summary-skeleton-${index}`} size="auto">
            <Stack spacing={1}>
              <Skeleton style={{ width: 96, height: 12 }} />
              <Skeleton style={{ width: 72, height: 18 }} />
            </Stack>
          </Grid>
        ))}
      </Grid>

      <Skeleton style={{ width: '100%', height: CHART_HEIGHT }} />
    </Stack>
  )
}
