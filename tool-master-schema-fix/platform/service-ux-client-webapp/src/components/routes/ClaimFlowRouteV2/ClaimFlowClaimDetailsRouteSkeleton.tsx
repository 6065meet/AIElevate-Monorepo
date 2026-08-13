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
 * Route-level loading skeleton for claim flow claim details.
 */
export function ClaimFlowClaimDetailsRouteSkeleton() {
  return (
    <PageContent
      data-component-name="ClaimFlowClaimDetailsRouteSkeleton"
      withBottomPadding
    >
      <PageContentHeader>
        <Grid container alignItems="center" wrap="nowrap" columnSpacing={2}>
          <Grid size="auto">
            <Skeleton style={{ width: 36, height: 36 }} />
          </Grid>

          <Grid size="auto">
            <Skeleton style={{ width: 220, height: 28 }} />
          </Grid>

          <Grid size="auto">
            <Skeleton style={{ width: 28, height: 28 }} />
          </Grid>

          <Grid size="auto">
            <Skeleton style={{ width: 124, height: 24 }} />
          </Grid>

          <Grid size="auto">
            <Skeleton style={{ width: 132, height: 24 }} />
          </Grid>
        </Grid>
      </PageContentHeader>

      <Stack spacing={3} style={{ paddingTop: 4 }}>
        <Grid container alignItems="stretch" fullWidth>
          <Grid size={{ xs: 12, md: 'grow' }}>
            <Card fullWidth fullHeight>
              <CardHeader>
                <Skeleton style={{ width: 176, height: 20 }} />
              </CardHeader>

              <CardContent>
                <Stack spacing={1}>
                  <Skeleton style={{ width: '100%', height: 14 }} />
                  <Skeleton style={{ width: '96%', height: 14 }} />
                  <Skeleton style={{ width: '82%', height: 14 }} />
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 'grow' }}>
            <Card fullWidth fullHeight>
              <CardHeader>
                <Grid
                  container
                  alignItems="center"
                  justifyContent="space-between"
                >
                  <Grid size="auto">
                    <Skeleton style={{ width: 176, height: 20 }} />
                  </Grid>
                  <Grid size="auto">
                    <Skeleton style={{ width: 122, height: 24 }} />
                  </Grid>
                </Grid>
              </CardHeader>

              <CardContent>
                <Stack spacing={1.5} style={{ paddingTop: 4 }}>
                  {Array.from(
                    { length: 3 },
                    (_, index) => `recommended-action-skeleton-${index}`
                  ).map(key => (
                    <Card key={key}>
                      <CardContent style={{ paddingTop: 8 }}>
                        <Grid container alignItems="center" columnSpacing={1}>
                          <Grid size="auto">
                            <Skeleton style={{ width: 24, height: 24 }} />
                          </Grid>
                          <Grid size="grow">
                            <Stack spacing={0.75}>
                              <Skeleton style={{ width: 160, height: 14 }} />
                              <Skeleton style={{ width: '88%', height: 12 }} />
                            </Stack>
                          </Grid>
                          <Grid size="auto">
                            <Skeleton style={{ width: 16, height: 16 }} />
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Grid container alignItems="center" columnSpacing={2}>
          <Grid size="auto">
            <Skeleton style={{ width: 72, height: 16 }} />
          </Grid>
          <Grid size="auto">
            <Skeleton style={{ width: 78, height: 16 }} />
          </Grid>
          <Grid size="auto">
            <Skeleton style={{ width: 64, height: 16 }} />
          </Grid>
        </Grid>

        <Card>
          <CardHeader>
            <Skeleton style={{ width: 160, height: 20 }} />
          </CardHeader>

          <CardContent>
            <Stack spacing={1}>
              <Skeleton style={{ width: '100%', height: 14 }} />
              <Skeleton style={{ width: '93%', height: 14 }} />
              <Skeleton style={{ width: '76%', height: 14 }} />
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    </PageContent>
  )
}
