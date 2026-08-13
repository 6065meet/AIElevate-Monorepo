import {
  Card,
  CardContent,
  CardHeader,
  Grid,
  Skeleton,
  Stack
} from '@/service-design-system'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'

/**
 * Route-level loading skeleton for claim flow encounter details.
 */
export function ClaimFlowEncounterDetailsRouteSkeleton() {
  return (
    <PageContent
      data-component-name="ClaimFlowEncounterDetailsRouteSkeleton"
      withBottomPadding
    >
      <PageContentHeader>
        <Grid container alignItems="center" wrap="nowrap" columnSpacing={2}>
          <Grid size="grow">
            <Grid container alignItems="center" wrap="nowrap" columnSpacing={2}>
              <Grid size="auto">
                <Skeleton style={{ width: 240, height: 28 }} />
              </Grid>

              <Grid size="auto">
                <Skeleton style={{ width: 28, height: 28 }} />
              </Grid>

              <Grid size="auto">
                <Skeleton style={{ width: 120, height: 24 }} />
              </Grid>

              <Grid size="auto">
                <Skeleton style={{ width: 132, height: 24 }} />
              </Grid>
            </Grid>
          </Grid>

          <Grid size="auto">
            <Skeleton style={{ width: 28, height: 28 }} />
          </Grid>
        </Grid>
      </PageContentHeader>

      <Stack spacing={3} style={{ paddingTop: 8 }}>
        <Card>
          <CardHeader>
            <Skeleton style={{ width: 108, height: 20 }} />
          </CardHeader>

          <CardContent>
            <Grid container columnSpacing={2} style={{ paddingTop: 4 }}>
              {Array.from(
                { length: 5 },
                (_, index) => `amount-skeleton-${index}`
              ).map(key => (
                <Grid key={key} size={{ md: 'grow' }} fullWidth>
                  <Stack spacing={1}>
                    <Skeleton style={{ width: 110, height: 14 }} />
                    <Skeleton style={{ width: 88, height: 20 }} />
                  </Stack>
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Skeleton style={{ width: 124, height: 20 }} />
          </CardHeader>

          <CardContent>
            <Grid container columnSpacing={2} style={{ paddingTop: 4 }}>
              <Grid size={{ md: 'grow' }} fullWidth>
                <Stack spacing={1.5} style={{ paddingTop: 2 }}>
                  {Array.from(
                    { length: 5 },
                    (_, index) => `left-info-skeleton-${index}`
                  ).map(key => (
                    <Grid
                      key={key}
                      container
                      alignItems="center"
                      justifyContent="space-between"
                    >
                      <Grid size="auto">
                        <Skeleton style={{ width: 110, height: 14 }} />
                      </Grid>
                      <Grid size="auto">
                        <Skeleton style={{ width: 160, height: 16 }} />
                      </Grid>
                    </Grid>
                  ))}
                </Stack>
              </Grid>

              <Grid size={{ md: 'grow' }} fullWidth>
                <Stack spacing={1.5} style={{ paddingTop: 2 }}>
                  {Array.from(
                    { length: 5 },
                    (_, index) => `right-info-skeleton-${index}`
                  ).map(key => (
                    <Grid
                      key={key}
                      container
                      alignItems="center"
                      justifyContent="space-between"
                    >
                      <Grid size="auto">
                        <Skeleton style={{ width: 110, height: 14 }} />
                      </Grid>
                      <Grid size="auto">
                        <Skeleton style={{ width: 160, height: 16 }} />
                      </Grid>
                    </Grid>
                  ))}
                </Stack>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      </Stack>
    </PageContent>
  )
}
