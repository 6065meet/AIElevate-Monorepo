import { useParams } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { match } from 'ts-pattern'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import { Stack, Tab, TabList, Tabs } from '@/service-design-system'
import { canRenderLoaderBreadcrumbItem } from '@/src/components/navigation/LoaderBreadcrumbLabel'
import { ClaimDetailCards } from '@/src/components/routes/ClaimFlowRouteV2/ClaimDetailCards'
import ClaimFlowBreadcrumbLabel from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowBreadcrumbLabel'
import ClaimFlowClaimDetailsDetailsTab from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsDetailsTab'
import ClaimFlowClaimDetailsFilesTab from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsFilesTab'
import {
  handleServiceRowClick,
  handleTabChange
} from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsRoute.handlers'
import { ClaimFlowClaimDetailsRouteSkeleton } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsRouteSkeleton'
import ClaimFlowClaimDetailsServicesTab from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsServicesTab'
import { ClaimFlowClaimDetailsUtilityBar } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsUtilityBar'
import { encounterDetailsLinkOptions } from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2RouteLinks'
import { Loader } from '@/src/components/ui/Loader'
import { getLoaderNotFoundState } from '@/src/components/ui/Loader/loaderNotFound'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageNotFound from '@/src/components/ui/PageNotFound'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import type {
  BreadcrumbInput,
  BreadcrumbNavigation
} from '@/src/stores/BreadcrumbStore'
import type { ClaimFlowClaimDetailsTabId } from '@/src/stores/ClaimFlowClaimDetailsRouteStore'
import { v2ListOrganizationIds } from '@/src/stores/ClaimFlowV2/v2GridOrganizationScope'

export type ClaimDetailTabId = ClaimFlowClaimDetailsTabId

const CLAIM_DETAIL_TABS: ClaimDetailTabId[] = ['details', 'services', 'files']

const CLAIM_FLOW_TRANS_BASE = 'routes.claimFlow.2' as const
const TRANS_BASE = 'routes.claimFlow.2.claimDetails' as const

const CLAIM_DETAIL_TAB_LABEL_KEYS: Record<
  ClaimDetailTabId,
  TranslationKeysWithoutInterpolations
> = {
  details: `${TRANS_BASE}.tabs.details.label`,
  services: `${TRANS_BASE}.tabs.services.label`,
  files: `${TRANS_BASE}.tabs.files.label`
}
interface ClaimFlowClaimDetailsRouteProps {
  tab: ClaimDetailTabId
}

/**
 * Claim Flow v2 claim details shell route.
 * Loads claim data to populate breadcrumbs and title while content tabs stay as placeholders.
 */
export default observer(function ClaimFlowClaimDetailsRoute({
  tab
}: ClaimFlowClaimDetailsRouteProps) {
  const { t } = useTypedI18n()
  const { claimFlowClaimDetailsRouteStore, rootStore } = useStores()
  const { claimId } = useParams({ strict: false })
  // Re-run the scoped load whenever the global org picker changes (the fetch
  // reads the live selection internally) so the detail page stays in sync with
  // the picker, mirroring the list pages, without a full page reload.
  const organizationScopeKey = (v2ListOrganizationIds(rootStore) ?? []).join(
    ','
  )

  useEffect(() => {
    if (!claimId) {
      return
    }

    void claimFlowClaimDetailsRouteStore.loadClaimDetails(claimId)
  }, [claimId, claimFlowClaimDetailsRouteStore, organizationScopeKey])

  if (!claimId) return <PageNotFound />

  const encounterId = claimFlowClaimDetailsRouteStore.encounterId
  const canRenderLoaderBreadcrumbs = canRenderLoaderBreadcrumbItem(
    claimFlowClaimDetailsRouteStore
  )
  const shouldShowEncounterBreadcrumb =
    canRenderLoaderBreadcrumbs &&
    (claimFlowClaimDetailsRouteStore.isClaimLoading || Boolean(encounterId))
  const claimConfidenceScore =
    claimFlowClaimDetailsRouteStore.claimConfidenceScore
  const denialReasoning = claimFlowClaimDetailsRouteStore.denialReasoning
  const claimReviewLastUpdatedAt =
    claimFlowClaimDetailsRouteStore.claimReviewLastUpdatedAt
  const isClaimDenied = claimFlowClaimDetailsRouteStore.isClaimDenied
  const isClaimFullyPaid = claimFlowClaimDetailsRouteStore.isClaimFullyPaid
  const recommendedActions = claimFlowClaimDetailsRouteStore.recommendedActions
  const onTabChange = handleTabChange(claimFlowClaimDetailsRouteStore)
  const onServiceRowClick = handleServiceRowClick(
    claimFlowClaimDetailsRouteStore
  )
  const notFoundTitle = t(`${TRANS_BASE}.notFound.title`)
  const notFoundState = getLoaderNotFoundState({
    copy: {
      title: notFoundTitle,
      description:
        claimFlowClaimDetailsRouteStore.shouldShowOrgScopeNotFoundHint
          ? t(`${TRANS_BASE}.notFound.descriptionOrgScoped`)
          : t(`${TRANS_BASE}.notFound.description`),
      buttonText: t(`${TRANS_BASE}.notFound.goBack`),
      documentTitle: t('document.title', { pageTitle: notFoundTitle })
    },
    buttonBehavior: () => claimFlowClaimDetailsRouteStore.navigateBack()
  })
  const shouldRenderClaimDetailCards =
    !claimFlowClaimDetailsRouteStore.isClaimLoading &&
    claimFlowClaimDetailsRouteStore.claim !== null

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
                store={claimFlowClaimDetailsRouteStore}
                displayId={encounterId}
              />
            ),
            ...(encounterId
              ? {
                  navigation: ensureValue<BreadcrumbNavigation>(
                    // Scope to the claim's org so the encounter (a business id
                    // that can span orgs) resolves directly, not via the
                    // disambiguation screen.
                    encounterDetailsLinkOptions({
                      encounterId,
                      organizationId:
                        claimFlowClaimDetailsRouteStore.organizationId
                    })
                  )
                }
              : {}),
            order: 1
          }
        ]
      : []),
    ...(canRenderLoaderBreadcrumbs
      ? [
          {
            label: (
              <ClaimFlowBreadcrumbLabel
                kind="claim"
                store={claimFlowClaimDetailsRouteStore}
                fallbackLabel={notFoundTitle}
              />
            ),
            navigation: ensureValue<BreadcrumbNavigation>({
              to: '/claim-flow/2/claims/$claimId/details',
              params: { claimId }
            }),
            order: shouldShowEncounterBreadcrumb ? 2 : 1,
            showLink: false
          }
        ]
      : [])
  ] satisfies BreadcrumbInput[]

  const tabContent = match(tab)
    .with('details', () => (
      <ClaimFlowClaimDetailsDetailsTab
        claimId={claimId}
        routeStore={claimFlowClaimDetailsRouteStore}
      />
    ))
    .with('services', () => (
      <ClaimFlowClaimDetailsServicesTab
        routeStore={claimFlowClaimDetailsRouteStore}
      />
    ))
    .with('files', () => <ClaimFlowClaimDetailsFilesTab claimId={claimId} />)
    .exhaustive()

  return (
    <Page breadcrumbs={claimFlowBreadcrumbs}>
      <Loader
        stores={claimFlowClaimDetailsRouteStore.loader}
        loadingComponent={<ClaimFlowClaimDetailsRouteSkeleton />}
        {...notFoundState.loaderProps}
      >
        <PageContent
          data-component-name="ClaimFlowClaimDetailsRoute"
          withBottomPadding
        >
          <PageContentHeader>
            <ClaimFlowClaimDetailsUtilityBar
              routeStore={claimFlowClaimDetailsRouteStore}
            />
          </PageContentHeader>

          <Stack spacing={2}>
            {shouldRenderClaimDetailCards ? (
              <ClaimDetailCards
                denialReasoning={denialReasoning}
                claimReviewLastUpdatedAt={claimReviewLastUpdatedAt}
                isClaimDenied={isClaimDenied}
                isClaimFullyPaid={isClaimFullyPaid}
                confidenceScore={claimConfidenceScore}
                recommendedActions={recommendedActions}
                onActionClick={onServiceRowClick}
              />
            ) : null}

            <Tabs selectedKey={tab} onSelectionChange={onTabChange}>
              <TabList
                aria-label={t(`${TRANS_BASE}.tabs.ariaLabel`)}
                variant="underlined"
              >
                {CLAIM_DETAIL_TABS.map(claimTab => (
                  <Tab key={claimTab} id={claimTab} variant="underlined">
                    {t(CLAIM_DETAIL_TAB_LABEL_KEYS[claimTab])}
                  </Tab>
                ))}
              </TabList>
            </Tabs>

            {tabContent}
          </Stack>
        </PageContent>
      </Loader>
    </Page>
  )
})
