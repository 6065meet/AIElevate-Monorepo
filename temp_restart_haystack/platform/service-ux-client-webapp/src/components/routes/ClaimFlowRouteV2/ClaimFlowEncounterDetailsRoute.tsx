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

export type EncounterDetailTabId = 'details' | 'claims' | 'files'

const CLAIM_FLOW_TRANS_BASE = 'routes.claimFlow.2' as const
const TRANS_BASE = 'routes.claimFlow.2.encounterDetails' as const

const ENCOUNTER_DETAIL_TABS: EncounterDetailTabId[] = [
  'details',
  'claims',
  'files'
]

const ENCOUNTER_DETAIL_TAB_LABEL_KEYS: Record<
  EncounterDetailTabId,
  TranslationKeysWithoutInterpolations
> = {
  details: `${TRANS_BASE}.tabs.details.label`,
  claims: `${TRANS_BASE}.tabs.claims.label`,
  files: `${TRANS_BASE}.tabs.files.label`
}

const ENCOUNTER_DETAIL_TAB_PLACEHOLDER_KEYS: Record<
  EncounterDetailTabId,
  TranslationKeysWithoutInterpolations
> = {
  details: `${TRANS_BASE}.tabs.details.placeholder`,
  claims: `${TRANS_BASE}.tabs.claims.placeholder`,
  files: `${TRANS_BASE}.tabs.files.placeholder`
}

interface ClaimFlowEncounterDetailsRouteProps {
  tab: EncounterDetailTabId
}

/**
 * Claim Flow v2 encounter details shell route.
 * Uses encounter ID from route params and keeps tab bodies as placeholders.
 */
export default function ClaimFlowEncounterDetailsRoute({
  tab
}: ClaimFlowEncounterDetailsRouteProps) {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const { encounterId } = useParams({ strict: false })

  if (!encounterId) return <PageNotFound />

  const handleTabChange = (key: Key) => {
    const selectedTab = String(key) as EncounterDetailTabId
    const tabLocations: Record<EncounterDetailTabId, string> = {
      details: ROUTES.CLAIM_FLOW_V2_ENCOUNTER_DETAILS,
      claims: ROUTES.CLAIM_FLOW_V2_ENCOUNTER_CLAIMS,
      files: ROUTES.CLAIM_FLOW_V2_ENCOUNTER_FILES
    }

    if (!ENCOUNTER_DETAIL_TABS.includes(selectedTab)) return

    navigate({ to: tabLocations[selectedTab], params: { encounterId } })
  }

  return (
    <Page
      breadcrumb={{
        label: t(`${CLAIM_FLOW_TRANS_BASE}.title`),
        navigation: ROUTES.CLAIM_FLOW_BASE,
        order: 0
      }}
    >
      <Page
        breadcrumb={{
          label: encounterId,
          navigation: {
            to: ROUTES.CLAIM_FLOW_V2_ENCOUNTER_DETAILS,
            params: { encounterId }
          },
          order: 1,
          showLink: false
        }}
      >
        <PageContent data-component-name="ClaimFlowEncounterDetailsRoute">
          <PageContentHeader>
            <PageHeader
              title={encounterId}
              instructions={t(`${TRANS_BASE}.description`)}
            />
          </PageContentHeader>

          <Tabs selectedKey={tab} onSelectionChange={handleTabChange}>
            <TabList
              aria-label={t(`${TRANS_BASE}.tabs.ariaLabel`)}
              variant="underlined"
              className="border-b border-border"
            >
              {ENCOUNTER_DETAIL_TABS.map(encounterTab => (
                <Tab key={encounterTab} id={encounterTab} variant="underlined">
                  {t(ENCOUNTER_DETAIL_TAB_LABEL_KEYS[encounterTab])}
                </Tab>
              ))}
            </TabList>
          </Tabs>

          <div className="pt-4 text-sm text-muted-foreground">
            {t(ENCOUNTER_DETAIL_TAB_PLACEHOLDER_KEYS[tab])}
          </div>
        </PageContent>
      </Page>
    </Page>
  )
}
