import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo } from 'react'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import { EMPTY_VALUE_DISPLAY, Stack } from '@/service-design-system'
import { canRenderLoaderBreadcrumbItem } from '@/src/components/navigation/LoaderBreadcrumbLabel'
import ClaimFlowBreadcrumbLabel from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowBreadcrumbLabel'
import { ClaimFlowDisambiguationView } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowDisambiguationView'
import { ClaimFlowEncounterClaimsList } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterClaimsList'
import { ClaimFlowEncounterDetailsDetailsTabCards } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterDetailsDetailsTabCards'
import { ClaimFlowEncounterDetailsRouteSkeleton } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterDetailsRouteSkeleton'
import { ClaimFlowEncounterDetailsUtilityBar } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncounterDetailsUtilityBar'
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
import { ClaimFlowEncounterDetailsRouteStore } from '@/src/stores/ClaimFlowEncounterDetailsRouteStore'
import { v2ListOrganizationIds } from '@/src/stores/ClaimFlowV2/v2GridOrganizationScope'

const CLAIM_FLOW_TRANS_BASE = 'routes.claimFlow.2' as const
const TRANS_BASE = 'routes.claimFlow.2.encounterDetails' as const

/** Claim Flow v2 encounter details route. */
export default observer(function ClaimFlowEncounterDetailsRoute() {
  const { t } = useTypedI18n()
  const { rootStore } = useStores()
  const { encounterId } = useParams({ strict: false })
  const { orgId, organizationIds } = useSearch({ strict: false })
  const navigate = useNavigate()
  const routeStore = useMemo(
    () => new ClaimFlowEncounterDetailsRouteStore(rootStore),
    [rootStore]
  )
  // Re-run the scoped load whenever the global org picker changes (the fetch
  // reads the live selection internally) so the detail page stays in sync with
  // the picker, mirroring the list pages, without a full page reload.
  const organizationScopeKey = (v2ListOrganizationIds(rootStore) ?? []).join(
    ','
  )

  useEffect(() => {
    if (!encounterId) {
      return
    }

    void routeStore.loadEncounterDetails(encounterId, orgId)
  }, [encounterId, orgId, routeStore, organizationScopeKey])

  if (!encounterId) return <PageNotFound />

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
  const shouldRenderEncounterBreadcrumb =
    canRenderLoaderBreadcrumbItem(routeStore)

  const claimFlowBreadcrumbs = [
    {
      label: t(`${CLAIM_FLOW_TRANS_BASE}.title`),
      navigation: '/claim-flow',
      order: 0
    },
    ...(shouldRenderEncounterBreadcrumb
      ? [
          {
            label: (
              <ClaimFlowBreadcrumbLabel
                kind="encounter"
                store={routeStore}
                fallbackLabel={notFoundTitle}
              />
            ),
            navigation: ensureValue<BreadcrumbNavigation>({
              to: '/claim-flow/2/encounters/$encounterId/details',
              params: { encounterId }
            }),
            order: 1,
            showLink: false
          }
        ]
      : [])
  ] satisfies BreadcrumbInput[]

  return (
    <Page breadcrumbs={claimFlowBreadcrumbs}>
      <Loader
        stores={routeStore.loader}
        loadingComponent={<ClaimFlowEncounterDetailsRouteSkeleton />}
        {...notFoundState.loaderProps}
      >
        <PageContent
          data-component-name="ClaimFlowEncounterDetailsRoute"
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
                    label: t(`${TRANS_BASE}.disambiguation.rows.payer`),
                    value: match.payer.name
                  },
                  {
                    label: t(`${TRANS_BASE}.disambiguation.rows.patient`),
                    value: match.patientName ?? EMPTY_VALUE_DISPLAY
                  },
                  {
                    label: t(`${TRANS_BASE}.disambiguation.rows.dateOfService`),
                    value: match.dateOfService ?? EMPTY_VALUE_DISPLAY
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
                  to: '/claim-flow/2/encounters/$encounterId/details',
                  params: { encounterId },
                  // Preserve the global org-picker selection; set the
                  // bookmarkable disambiguation orgId.
                  search: { organizationIds, orgId: organizationId }
                })
              }
            />
          ) : (
            <>
              <PageContentHeader>
                <ClaimFlowEncounterDetailsUtilityBar routeStore={routeStore} />
              </PageContentHeader>

              {routeStore.encounter && (
                <Stack spacing={3}>
                  <ClaimFlowEncounterDetailsDetailsTabCards
                    routeStore={routeStore}
                  />
                  <ClaimFlowEncounterClaimsList
                    encounterId={encounterId}
                    organizationId={routeStore.encounter.organizationId}
                  />
                </Stack>
              )}
            </>
          )}
        </PageContent>
      </Loader>
    </Page>
  )
})
