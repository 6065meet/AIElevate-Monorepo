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
 * Route-level loading skeleton for claim flow service details.
 */
export function ClaimFlowServiceDetailsRouteSkeleton() {
  return (
    <PageContent
      data-component-name="ClaimFlowServiceDetailsRouteSkeleton"
      withBottomPadding
    >
      <PageContentHeader>
        <Grid container alignItems="center" wrap="nowrap" columnSpacing={2}>
          <Grid size="grow">
            <Grid container alignItems="center" wrap="nowrap" columnSpacing={2}>
              <Grid size="auto">
                <Skeleton style={{ width: 36, height: 36 }} />
              </Grid>

              <Grid size="auto">
                <Skeleton style={{ width: 232, height: 28 }} />
              </Grid>

              <Grid size="auto">
                <Skeleton style={{ width: 28, height: 28 }} />
              </Grid>

              <Grid size="auto">
                <Skeleton style={{ width: 108, height: 24 }} />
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
        <Grid container columnSpacing={3} rowSpacing={3} alignItems="stretch">
          <Grid size={{ xs: 12, md: 4 }} fullWidth>
            <Card fullWidth fullHeight>
              <CardHeader>
                <Skeleton style={{ width: 176, height: 20 }} />
              </CardHeader>

              <CardContent>
                <Stack spacing={1.5} style={{ paddingTop: 4 }}>
                  <Skeleton style={{ width: '100%', height: 14 }} />
                  <Skeleton style={{ width: '94%', height: 14 }} />
                  <Skeleton style={{ width: '88%', height: 14 }} />
                  <Skeleton style={{ width: '72%', height: 14 }} />
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 8 }} fullWidth>
            <Stack spacing={3}>
              <Card>
                <CardHeader>
                  <Stack spacing={1}>
                    <Skeleton style={{ width: 320, height: 20 }} />
                    <Skeleton style={{ width: 176, height: 14 }} />
                  </Stack>
                </CardHeader>

                <CardContent>
                  <Stack spacing={1} style={{ paddingTop: 4 }}>
                    <Skeleton style={{ width: '100%', height: 14 }} />
                    <Skeleton style={{ width: '84%', height: 14 }} />
                  </Stack>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <Skeleton style={{ width: 108, height: 20 }} />
                </CardHeader>

                <CardContent>
                  <Grid container columnSpacing={2} style={{ paddingTop: 4 }}>
                    {Array.from({ length: 5 }, (_, index) => index).map(
                      index => (
                        <Grid
                          key={`service-amount-skeleton-${index}`}
                          size={{ xs: 12, md: 'grow' }}
                          fullWidth
                        >
                          <Stack spacing={1}>
                            <Skeleton style={{ width: 104, height: 14 }} />
                            <Skeleton style={{ width: 88, height: 20 }} />
                          </Stack>
                        </Grid>
                      )
                    )}
                  </Grid>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <Skeleton style={{ width: 164, height: 20 }} />
                </CardHeader>

                <CardContent>
                  <Stack spacing={1.5} style={{ paddingTop: 4 }}>
                    {Array.from({ length: 3 }, (_, index) => index).map(
                      index => (
                        <Grid
                          key={`appeal-comparison-skeleton-${index}`}
                          container
                          alignItems="center"
                          justifyContent="space-between"
                        >
                          <Grid size="auto">
                            <Skeleton style={{ width: 92, height: 14 }} />
                          </Grid>
                          <Grid size="auto">
                            <Skeleton style={{ width: 124, height: 14 }} />
                          </Grid>
                          <Grid size="auto">
                            <Skeleton style={{ width: 140, height: 14 }} />
                          </Grid>
                        </Grid>
                      )
                    )}
                  </Stack>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <Skeleton style={{ width: 156, height: 20 }} />
                </CardHeader>

                <CardContent>
                  <Stack spacing={1.5} style={{ paddingTop: 4 }}>
                    {Array.from({ length: 4 }, (_, index) => index).map(
                      index => (
                        <Grid
                          key={`documents-needed-skeleton-${index}`}
                          container
                          alignItems="center"
                          columnSpacing={1}
                        >
                          <Grid size="auto">
                            <Skeleton style={{ width: 16, height: 16 }} />
                          </Grid>
                          <Grid size="auto">
                            <Skeleton style={{ width: 180, height: 14 }} />
                          </Grid>
                        </Grid>
                      )
                    )}
                  </Stack>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <Skeleton style={{ width: 124, height: 20 }} />
                </CardHeader>

                <CardContent>
                  <Grid
                    container
                    columnSpacing={2}
                    rowSpacing={2}
                    style={{ paddingTop: 4 }}
                  >
                    {Array.from({ length: 3 }, (_, index) => index).map(
                      index => (
                        <Grid
                          key={`agent-finding-skeleton-${index}`}
                          size={{ xs: 12, md: 4 }}
                          fullWidth
                        >
                          <Card fullWidth>
                            <CardContent style={{ paddingTop: 8 }}>
                              <Stack spacing={1}>
                                <Skeleton style={{ width: 112, height: 16 }} />
                                <Skeleton
                                  style={{ width: '100%', height: 12 }}
                                />
                                <Skeleton
                                  style={{ width: '82%', height: 12 }}
                                />
                              </Stack>
                            </CardContent>
                          </Card>
                        </Grid>
                      )
                    )}
                  </Grid>
                </CardContent>
              </Card>
            </Stack>
          </Grid>
        </Grid>
      </Stack>
    </PageContent>
  )
}
