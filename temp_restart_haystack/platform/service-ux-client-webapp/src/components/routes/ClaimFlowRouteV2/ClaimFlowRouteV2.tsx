import { useLocation, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { Tab, TabList, TabPanel, Tabs } from '@/service-design-system'
import ClaimFlowClaimsTab from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimsTab'
import ClaimFlowEncountersTab from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowEncountersTab'
import ClaimFlowServicesTab from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowServicesTab'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import { ROUTES } from '@/src/config/routeConstants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'

const TRANS_BASE = 'routes.claimFlow.2' as const
const TABS_TRANS_BASE = `${TRANS_BASE}.tabs` as const

const CLAIM_FLOW_V2_TABS = ['encounters', 'claims', 'services'] as const

type ClaimFlowV2TabId = (typeof CLAIM_FLOW_V2_TABS)[number]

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

const CLAIM_FLOW_V2_TAB_ROUTES: Record<ClaimFlowV2TabId, string> = {
  claims: ROUTES.CLAIM_FLOW_V2_CLAIMS_BASE,
  encounters: ROUTES.CLAIM_FLOW_V2_ENCOUNTERS_BASE,
  services: ROUTES.CLAIM_FLOW_V2_SERVICES_BASE
}

function getTabFromPathname(pathname: string): ClaimFlowV2TabId {
  if (pathname.includes('/encounters')) return 'encounters'
  if (pathname.includes('/services')) return 'services'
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
    const tab = String(key) as ClaimFlowV2TabId
    if (!CLAIM_FLOW_V2_TABS.includes(tab)) return
    navigate({ to: CLAIM_FLOW_V2_TAB_ROUTES[tab] })
  }

  return (
    <Page
      data-component-name="ClaimFlowRouteV2"
      breadcrumb={{
        label: t(`${TRANS_BASE}.title`),
        navigation: ROUTES.CLAIM_FLOW_BASE
      }}
    >
      <PageContent>
        <PageContentHeader>
          <PageHeader
            title={t(`${TRANS_BASE}.title`)}
            instructions={t(`${TRANS_BASE}.description`)}
          />
        </PageContentHeader>
        <Tabs selectedKey={currentTab} onSelectionChange={handleTabChange}>
          <TabList
            aria-label={t(`${TRANS_BASE}.title`)}
            variant="content-toggle"
          >
            {CLAIM_FLOW_V2_TABS.map(tab => (
              <Tab key={tab} id={tab} variant="content-toggle">
                {t(CLAIM_FLOW_V2_TAB_LABEL_KEYS[tab])}
              </Tab>
            ))}
          </TabList>

          {CLAIM_FLOW_V2_TABS.map(tab => {
            const TabComponent = CLAIM_FLOW_V2_TAB_COMPONENTS[tab]

            return (
              <TabPanel key={tab} id={tab}>
                {currentTab === tab && <TabComponent />}
              </TabPanel>
            )
          })}
        </Tabs>
      </PageContent>
    </Page>
  )
})
