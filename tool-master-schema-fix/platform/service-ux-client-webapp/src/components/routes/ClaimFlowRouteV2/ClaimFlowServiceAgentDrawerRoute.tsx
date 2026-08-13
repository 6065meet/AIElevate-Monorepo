import { useNavigate, useParams } from '@tanstack/react-router'
import type { Key } from 'react'
import {
  Paragraph,
  Tab,
  TabList,
  TabPanel,
  Tabs
} from '@/service-design-system'
import {
  DrawerCloseButton,
  DrawerContainer,
  DrawerContent,
  DrawerSectionHeader
} from '@/src/components/ui/DrawerLayout'
import PageNotFound from '@/src/components/ui/PageNotFound'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export type ServiceAgentTabId = 'details' | 'logs'

const TRANS_BASE = 'routes.claimFlow.2.serviceAgentDrawer' as const
const TABS: ServiceAgentTabId[] = ['details', 'logs']

/**
 * Narrows an arbitrary tab key to a valid service agent tab id.
 */
function isServiceAgentTabId(value: string): value is ServiceAgentTabId {
  return TABS.some(tab => tab === value)
}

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
    const selectedTab = String(key)
    if (!isServiceAgentTabId(selectedTab)) return

    const tabLocations: Record<ServiceAgentTabId, string> = {
      details: '/claim-flow/2/services/$serviceId/agents/$agentId/details',
      logs: '/claim-flow/2/services/$serviceId/agents/$agentId/logs'
    }

    navigate({
      to: tabLocations[selectedTab],
      params: { serviceId, agentId }
    })
  }

  const handleClose = () => {
    navigate({
      to: '/claim-flow/2/services/$serviceId/details',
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
          <Paragraph variant="body" tone="muted">
            {t(`${TRANS_BASE}.description`)}
          </Paragraph>
        </div>
      </DrawerSectionHeader>

      <Tabs
        fill
        allowShrink
        selectedKey={tab}
        onSelectionChange={handleTabChange}
      >
        <TabList
          aria-label={t(`${TRANS_BASE}.tabs.ariaLabel`)}
          variant="underlined"
          className="border-b border-token-base-border px-6"
        >
          <Tab key="details" id="details" variant="underlined">
            {t(`${TRANS_BASE}.tabs.details.label`)}
          </Tab>
          <Tab key="logs" id="logs" variant="underlined">
            {t(`${TRANS_BASE}.tabs.logs.label`)}
          </Tab>
        </TabList>

        <TabPanel key={tab} id={tab} fill allowShrink>
          <DrawerContent className="py-4">
            <Paragraph variant="body" tone="muted">
              {t(`${TRANS_BASE}.tabs.${tab}.placeholder`)}
            </Paragraph>
          </DrawerContent>
        </TabPanel>
      </Tabs>
    </DrawerContainer>
  )
}
