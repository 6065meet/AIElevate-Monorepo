import { useLocation, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { Tab, TabList } from '@/service-design-system'
import ClaimFlowClaimsTab from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimsTab'
import ClaimFlowEncountersTab from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncountersTab'
import ClaimFlowServicesTab from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServicesTab'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import { PageTabPanel, PageTabs } from '@/src/components/ui/PageTabs'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import type { ValidRoutePath } from '@/src/types/router'
import { pickGlobalSearchParams } from '@/src/utils/organizationIdsSearchParam'

const TRANS_BASE = 'routes.claimFlow.2' as const
const TABS_TRANS_BASE = `${TRANS_BASE}.tabs` as const

const CLAIM_FLOW_V2_TABS = ['encounters', 'claims', 'services'] as const

type ClaimFlowV2TabId = (typeof CLAIM_FLOW_V2_TABS)[number]

/**
 * Narrows an arbitrary tab key to a valid claim flow v2 tab id.
 */
function isClaimFlowV2TabId(value: string): value is ClaimFlowV2TabId {
  return CLAIM_FLOW_V2_TABS.some(tab => tab === value)
}

const DEFAULT_TAB: ClaimFlowV2TabId = 'claims'

const CLAIM_FLOW_V2_TAB_LABEL_KEYS: Record<
  ClaimFlowV2TabId,
  TranslationKeysWithoutInterpolations
> = {
  encounters: `${TABS_TRANS_BASE}.encounters.label`,
  claims: `${TABS_TRANS_BASE}.claims.label`,
  services: `${TABS_TRANS_BASE}.services.label`
}

const CLAIM_FLOW_V2_TAB_COMPONENTS: Record<
  ClaimFlowV2TabId,
  React.ComponentType
> = {
  encounters: ClaimFlowEncountersTab,
  claims: ClaimFlowClaimsTab,
  services: ClaimFlowServicesTab
}

const CLAIM_FLOW_V2_TAB_ROUTES = {
  claims: '/claim-flow/2/claims',
  encounters: '/claim-flow/2/encounters',
  services: '/claim-flow/2/services'
} satisfies Record<ClaimFlowV2TabId, ValidRoutePath>

export function getTabFromPathname(pathname: string): ClaimFlowV2TabId {
  if (
    pathname === CLAIM_FLOW_V2_TAB_ROUTES.encounters ||
    pathname.startsWith(`${CLAIM_FLOW_V2_TAB_ROUTES.encounters}/`)
  ) {
    return 'encounters'
  }

  if (
    pathname === CLAIM_FLOW_V2_TAB_ROUTES.services ||
    pathname.startsWith(`${CLAIM_FLOW_V2_TAB_ROUTES.services}/`)
  ) {
    return 'services'
  }

  return DEFAULT_TAB
}

/**
 * Claim Flow v2 — tabbed list view.
 * The active tab is driven by the current URL path:
 *   /claim-flow/2/claims      → claims tab
 *   /claim-flow/2/encounters  → encounters tab
 *   /claim-flow/2/services    → services tab
 */
export default observer(function ClaimFlowRouteV2() {
  const { t } = useTypedI18n()
  const location = useLocation()
  const navigate = useNavigate()

  const currentTab = getTabFromPathname(location.pathname)

  const handleTabChange = (key: React.Key) => {
    const tab = String(key)
    if (!isClaimFlowV2TabId(tab)) return
    // Each tab owns its own filters/sort. Drop the current view's filter/sort
    // params when switching tabs so they don't carry over; only the global
    // organization filter persists. Combined with each grid treating its URL as
    // the source of truth, the destination tab starts from a clean state
    // (AI-14339).
    navigate({
      to: CLAIM_FLOW_V2_TAB_ROUTES[tab],
      search: prev => pickGlobalSearchParams(prev)
    })
  }

  return (
    <Page
      data-component-name="ClaimFlowRouteV2"
      breadcrumb={{
        label: t(`${TRANS_BASE}.title`),
        navigation: '/claim-flow'
      }}
    >
      <PageContent bottomPadding="sm" fullHeight allowShrink>
        <PageContentHeader>
          <PageHeader
            title={t(`${TRANS_BASE}.title`)}
            instructions={t(`${TRANS_BASE}.description`)}
          />
        </PageContentHeader>

        <PageTabs selectedKey={currentTab} onSelectionChange={handleTabChange}>
          <TabList aria-label={t(`${TRANS_BASE}.title`)} variant="underlined">
            {CLAIM_FLOW_V2_TABS.map(tab => (
              <Tab key={tab} id={tab} variant="underlined">
                {t(CLAIM_FLOW_V2_TAB_LABEL_KEYS[tab])}
              </Tab>
            ))}
          </TabList>

          {CLAIM_FLOW_V2_TABS.map(tab => {
            const TabComponent = CLAIM_FLOW_V2_TAB_COMPONENTS[tab]

            return (
              <PageTabPanel key={tab} id={tab}>
                {currentTab === tab && <TabComponent />}
              </PageTabPanel>
            )
          })}
        </PageTabs>
      </PageContent>
    </Page>
  )
})
