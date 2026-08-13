import { useNavigate, useParams } from '@tanstack/react-router'
import type { Key } from 'react'
import { Tab, TabList, Tabs } from '@/service-design-system'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import PageNotFound from '@/src/components/ui/PageNotFound'
import { ROUTES } from '@/src/config/routeConstants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { useGetClaimByIdQuery } from '@/src/queries/useGetClaimByIdQuery'

export type ClaimDetailTabId = 'details' | 'services' | 'files'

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

const CLAIM_DETAIL_TAB_PLACEHOLDER_KEYS: Record<
  ClaimDetailTabId,
  TranslationKeysWithoutInterpolations
> = {
  details: `${TRANS_BASE}.tabs.details.placeholder`,
  services: `${TRANS_BASE}.tabs.services.placeholder`,
  files: `${TRANS_BASE}.tabs.files.placeholder`
}

interface ClaimFlowClaimDetailsRouteProps {
  tab: ClaimDetailTabId
}

/**
 * Claim Flow v2 claim details shell route.
 * Loads claim data to populate breadcrumbs and title while content tabs stay as placeholders.
 */
export default function ClaimFlowClaimDetailsRoute({
  tab
}: ClaimFlowClaimDetailsRouteProps) {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const { claimId } = useParams({ strict: false })

  const claimQuery = useGetClaimByIdQuery({ id: claimId ?? '' }, !!claimId)

  if (!claimId) return <PageNotFound />

  if (claimQuery.isError) {
    return <PageNotFound />
  }

  const claimEntity = claimQuery.data
  const claimDisplayId = claimEntity?.id ?? t('common.loading')
  const encounterId = claimEntity?.encounter.id
  const services = claimEntity?.services ?? []

  const handleTabChange = (key: Key) => {
    const selectedTab = String(key) as ClaimDetailTabId
    const tabLocations: Record<ClaimDetailTabId, string> = {
      details: ROUTES.CLAIM_FLOW_V2_CLAIM_DETAILS,
      services: ROUTES.CLAIM_FLOW_V2_CLAIM_SERVICES,
      files: ROUTES.CLAIM_FLOW_V2_CLAIM_FILES
    }

    if (!CLAIM_DETAIL_TABS.includes(selectedTab)) return

    navigate({ to: tabLocations[selectedTab], params: { claimId } })
  }

  const encounterBreadcrumb = encounterId
    ? {
        label: encounterId,
        navigation: {
          to: ROUTES.CLAIM_FLOW_V2_ENCOUNTER_DETAILS,
          params: { encounterId }
        },
        order: 1
      }
    : {
        label: t('common.loading'),
        navigation: ROUTES.CLAIM_FLOW_BASE,
        order: 1,
        showLink: false as const
      }

  const handleServiceRowClick = (serviceId: string) => {
    navigate({
      to: ROUTES.CLAIM_FLOW_V2_SERVICE_DETAILS,
      params: { serviceId }
    })
  }

  return (
    <Page
      breadcrumb={{
        label: t(`${CLAIM_FLOW_TRANS_BASE}.title`),
        navigation: ROUTES.CLAIM_FLOW_BASE,
        order: 0
      }}
    >
      <Page breadcrumb={encounterBreadcrumb}>
        <Page
          breadcrumb={{
            label: claimDisplayId,
            navigation: {
              to: ROUTES.CLAIM_FLOW_V2_CLAIM_DETAILS,
              params: { claimId }
            },
            order: 2,
            showLink: false
          }}
        >
          <PageContent data-component-name="ClaimFlowClaimDetailsRoute">
            <PageContentHeader>
              <PageHeader
                title={claimDisplayId}
                instructions={t(`${TRANS_BASE}.description`)}
              />
            </PageContentHeader>

            <Tabs selectedKey={tab} onSelectionChange={handleTabChange}>
              <TabList
                aria-label={t(`${TRANS_BASE}.tabs.ariaLabel`)}
                variant="underlined"
                className="border-b border-border"
              >
                {CLAIM_DETAIL_TABS.map(claimTab => (
                  <Tab key={claimTab} id={claimTab} variant="underlined">
                    {t(CLAIM_DETAIL_TAB_LABEL_KEYS[claimTab])}
                  </Tab>
                ))}
              </TabList>
            </Tabs>

            {tab === 'services' && !claimQuery.isLoading ? (
              <div className="pt-4 space-y-2">
                {services.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    {t(`${TRANS_BASE}.tabs.services.emptyState`)}
                  </div>
                ) : (
                  services.map(service => (
                    <button
                      type="button"
                      key={service.id}
                      className="w-full rounded-md border border-border px-4 py-3 text-left hover:bg-muted/50 transition-colors"
                      onClick={() => handleServiceRowClick(service.id)}
                    >
                      <div className="text-sm font-semibold">{service.id}</div>
                      <div className="text-sm text-muted-foreground">
                        {service.procedure?.description ??
                          t(`${TRANS_BASE}.tabs.services.placeholder`)}
                      </div>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <div className="pt-4 text-sm text-muted-foreground">
                {claimQuery.isLoading
                  ? t('common.loading')
                  : t(CLAIM_DETAIL_TAB_PLACEHOLDER_KEYS[tab])}
              </div>
            )}
          </PageContent>
        </Page>
      </Page>
    </Page>
  )
}
