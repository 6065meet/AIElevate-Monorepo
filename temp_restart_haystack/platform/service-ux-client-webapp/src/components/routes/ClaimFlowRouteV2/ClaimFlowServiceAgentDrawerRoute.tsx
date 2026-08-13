import { useNavigate, useParams } from '@tanstack/react-router'
import type { Key } from 'react'
import { Tab, TabList, TabPanel, Tabs } from '@/service-design-system'
import {
  DrawerCloseButton,
  DrawerContainer,
  DrawerContent,
  DrawerSectionHeader
} from '@/src/components/ui/DrawerLayout'
import PageNotFound from '@/src/components/ui/PageNotFound'
import { ROUTES } from '@/src/config/routeConstants'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export type ServiceAgentTabId = 'details' | 'logs'

const TRANS_BASE = 'routes.claimFlow.2.serviceAgentDrawer' as const
const TABS: ServiceAgentTabId[] = ['details', 'logs']

interface ClaimFlowServiceAgentDrawerRouteProps {
  tab: ServiceAgentTabId
}

/**
 * Drawer route shell for service agent details/logs tabs.
 */
export default function ClaimFlowServiceAgentDrawerRoute({
  tab
}: ClaimFlowServiceAgentDrawerRouteProps) {
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const { serviceId, agentId } = useParams({ strict: false })

  if (!serviceId || !agentId) return <PageNotFound />

  const handleTabChange = (key: Key) => {
    const selectedTab = String(key) as ServiceAgentTabId
    if (!TABS.includes(selectedTab)) return

    const tabLocations: Record<ServiceAgentTabId, string> = {
      details: ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT_DETAILS,
      logs: ROUTES.CLAIM_FLOW_V2_SERVICE_AGENT_LOGS
    }

    navigate({
      to: tabLocations[selectedTab],
      params: { serviceId, agentId }
    })
  }

  const handleClose = () => {
    navigate({
      to: ROUTES.CLAIM_FLOW_V2_SERVICE_DETAILS,
      params: { serviceId }
    })
  }

  return (
    <DrawerContainer>
      <DrawerSectionHeader
        actions={<DrawerCloseButton onPress={handleClose} />}
      >
        <div>
          <h3 className="text-base font-semibold">{agentId}</h3>
          <p className="text-sm text-muted-foreground">
            {t(`${TRANS_BASE}.description`)}
          </p>
        </div>
      </DrawerSectionHeader>

      <Tabs
        selectedKey={tab}
        onSelectionChange={handleTabChange}
        className="flex-1 flex flex-col min-h-0"
      >
        <TabList
          aria-label={t(`${TRANS_BASE}.tabs.ariaLabel`)}
          variant="underlined"
          className="border-b border-border px-6"
        >
          <Tab key="details" id="details" variant="underlined">
            {t(`${TRANS_BASE}.tabs.details.label`)}
          </Tab>
          <Tab key="logs" id="logs" variant="underlined">
            {t(`${TRANS_BASE}.tabs.logs.label`)}
          </Tab>
        </TabList>

        <TabPanel key={tab} id={tab} className="flex-1 min-h-0">
          <DrawerContent className="py-4">
            <p className="text-sm text-muted-foreground">
              {t(`${TRANS_BASE}.tabs.${tab}.placeholder`)}
            </p>
          </DrawerContent>
        </TabPanel>
      </Tabs>
    </DrawerContainer>
  )
}
