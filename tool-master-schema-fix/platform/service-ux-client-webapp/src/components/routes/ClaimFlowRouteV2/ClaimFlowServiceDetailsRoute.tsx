import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo } from 'react'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import { EMPTY_VALUE_DISPLAY, Stack } from '@/service-design-system'
import { canRenderLoaderBreadcrumbItem } from '@/src/components/navigation/LoaderBreadcrumbLabel'
import ClaimFlowBreadcrumbLabel from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowBreadcrumbLabel'
import { ClaimFlowDisambiguationView } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowDisambiguationView'
import { ClaimFlowServiceDetailsCardsShell } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceDetailsCardsShell'
import { ClaimFlowServiceDetailsRouteSkeleton } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceDetailsRouteSkeleton'
import { ClaimFlowServiceDetailsUtilityBar } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServiceDetailsUtilityBar'
import { encounterDetailsLinkOptions } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2RouteLinks'
import { Loader } from '@/src/components/ui/Loader'
import { getLoaderNotFoundState } from '@/src/components/ui/Loader/loaderNotFound'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageNotFound from '@/src/components/ui/PageNotFound'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  BreadcrumbInput,
  BreadcrumbNavigation
} from '@/src/stores/BreadcrumbStore'
import { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'
import { v2ListOrganizationIds } from '@/src/stores/ClaimFlowV2/v2GridOrganizationScope'

const CLAIM_FLOW_TRANS_BASE = 'routes.claimFlow.2'
const TRANS_BASE = 'routes.claimFlow.2.serviceDetails' as const

/**
 * Claim Flow v2 service details route.
 */
export default observer(function ClaimFlowServiceDetailsRoute() {
  const { t } = useTypedI18n()
  const { rootStore } = useStores()
  const { serviceId } = useParams({ strict: false })
  const { orgId, organizationIds, claimId } = useSearch({ strict: false })
  const navigate = useNavigate()
  const routeStore = useMemo(
    () => new ClaimFlowServiceDetailsRouteStore(rootStore),
    [rootStore]
  )
  // Re-run the scoped load whenever the global org picker changes (the fetch
  // reads the live selection internally) so the detail page stays in sync with
  // the picker, mirroring the list pages, without a full page reload.
  const organizationScopeKey = (v2ListOrganizationIds(rootStore) ?? []).join(
    ','
  )

  useEffect(() => {
    if (!serviceId) {
      return
    }

    void routeStore.loadServiceDetails(serviceId, orgId, claimId)
  }, [routeStore, serviceId, orgId, claimId, organizationScopeKey])

  if (!serviceId) return <PageNotFound />

  const encounterId = routeStore.encounterId
  const claimDisplayId = routeStore.claimDisplayId
  const claimRouteId = routeStore.claimRouteId
  const canRenderLoaderBreadcrumbs = canRenderLoaderBreadcrumbItem(routeStore)
  const shouldShowEncounterBreadcrumb =
    canRenderLoaderBreadcrumbs &&
    (routeStore.loader.isLoading || Boolean(encounterId))
  const shouldShowClaimBreadcrumb =
    canRenderLoaderBreadcrumbs &&
    (routeStore.loader.isLoading || Boolean(claimDisplayId))
  const notFoundTitle = t(`${TRANS_BASE}.notFound.title`)
  const notFoundState = getLoaderNotFoundState({
    copy: {
      title: notFoundTitle,
      description: routeStore.shouldShowOrgScopeNotFoundHint
        ? t(`${TRANS_BASE}.notFound.descriptionOrgScoped`)
        : t(`${TRANS_BASE}.notFound.description`),
      buttonText: t(`${TRANS_BASE}.notFound.goBack`),
      documentTitle: t('document.title', { pageTitle: notFoundTitle })
    },
    buttonBehavior: () => routeStore.navigateBack()
  })

  const claimFlowBreadcrumbs = [
    {
      label: t(`${CLAIM_FLOW_TRANS_BASE}.title`),
      navigation: '/claim-flow',
      order: 0
    },
    ...(shouldShowEncounterBreadcrumb
      ? [
          {
            label: (
              <ClaimFlowBreadcrumbLabel
                kind="encounter"
                store={routeStore}
                displayId={encounterId}
              />
            ),
            ...(encounterId
              ? {
                  navigation: ensureValue<BreadcrumbNavigation>(
                    // Scope to the service's org so the encounter (a business id
                    // that can span orgs) resolves directly, not via the
                    // disambiguation screen.
                    encounterDetailsLinkOptions({
                      encounterId,
                      organizationId: routeStore.organizationId
                    })
                  )
                }
              : {}),
            order: 1
          }
        ]
      : []),
    ...(shouldShowClaimBreadcrumb
      ? [
          {
            label: (
              <ClaimFlowBreadcrumbLabel
                kind="claim"
                store={routeStore}
                displayId={claimDisplayId}
              />
            ),
            ...(claimRouteId
              ? {
                  navigation: ensureValue<BreadcrumbNavigation>({
                    to: '/claim-flow/2/claims/$claimId/details',
                    params: { claimId: claimRouteId }
                  })
                }
              : {}),
            order: shouldShowEncounterBreadcrumb ? 2 : 1
          }
        ]
      : []),
    ...(canRenderLoaderBreadcrumbs
      ? [
          {
            label: (
              <ClaimFlowBreadcrumbLabel
                kind="serviceLine"
                store={routeStore}
                fallbackLabel={notFoundTitle}
              />
            ),
            navigation: ensureValue<BreadcrumbNavigation>({
              to: '/claim-flow/2/services/$serviceId/details',
              params: { serviceId }
            }),
            order: shouldShowClaimBreadcrumb
              ? shouldShowEncounterBreadcrumb
                ? 3
                : 2
              : shouldShowEncounterBreadcrumb
                ? 2
                : 1,
            showLink: false
          }
        ]
      : [])
  ] satisfies BreadcrumbInput[]

  return (
    <Page breadcrumbs={claimFlowBreadcrumbs}>
      <Loader
        stores={routeStore.loader}
        loadingComponent={<ClaimFlowServiceDetailsRouteSkeleton />}
        {...notFoundState.loaderProps}
      >
        <PageContent
          data-component-name="ClaimFlowServiceDetailsRoute"
          withBottomPadding
        >
          {routeStore.isAmbiguous ? (
            <ClaimFlowDisambiguationView
              title={t(`${TRANS_BASE}.disambiguation.title`)}
              description={t(`${TRANS_BASE}.disambiguation.description`)}
              selectLabel={t(`${TRANS_BASE}.disambiguation.select`)}
              loadMoreLabel={t(`${TRANS_BASE}.disambiguation.loadMore`)}
              candidates={routeStore.ambiguousMatches.map(match => ({
                organizationId: match.organizationId,
                heading:
                  match.organizationName ||
                  t(`${TRANS_BASE}.disambiguation.unknownOrganization`),
                rows: [
                  {
                    label: t(`${TRANS_BASE}.disambiguation.rows.procedureCode`),
                    value: match.procedureCode ?? EMPTY_VALUE_DISPLAY
                  },
                  {
                    label: t(`${TRANS_BASE}.disambiguation.rows.payer`),
                    value: match.payer.name
                  },
                  {
                    label: t(`${TRANS_BASE}.disambiguation.rows.patient`),
                    value: match.patientName ?? EMPTY_VALUE_DISPLAY
                  },
                  {
                    label: t(`${TRANS_BASE}.disambiguation.rows.deniedAmount`),
                    value: t('common.currency', {
                      amount: match.deniedAmount ?? 0
                    })
                  }
                ]
              }))}
              onSelect={organizationId =>
                void navigate({
                  to: '/claim-flow/2/services/$serviceId/details',
                  params: { serviceId },
                  // Preserve the global org-picker selection; set the
                  // bookmarkable disambiguation orgId.
                  search: { organizationIds, orgId: organizationId }
                })
              }
            />
          ) : (
            <>
              <PageContentHeader>
                <ClaimFlowServiceDetailsUtilityBar routeStore={routeStore} />
              </PageContentHeader>

              {routeStore.service && (
                <Stack spacing={3} style={{ paddingTop: 8 }}>
                  <ClaimFlowServiceDetailsCardsShell routeStore={routeStore} />
                </Stack>
              )}
            </>
          )}
        </PageContent>
      </Loader>
    </Page>
  )
})
