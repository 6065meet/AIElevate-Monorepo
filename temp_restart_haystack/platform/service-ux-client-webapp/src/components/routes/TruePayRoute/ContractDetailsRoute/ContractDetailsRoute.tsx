import { Outlet, useLocation, useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Tab, TabList, TabPanel, Tabs } from '@/service-design-system'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ValidRoutePath } from '@/src/types/router'
import Page from '../../../ui/Page'
import PageContent from '../../../ui/PageContent'
import PageContentHeader from '../../../ui/PageContentHeader'
import PageHeader from '../../../ui/PageHeader'
import { ActivateContractButton } from './ActivateContractButton'
import { ContractDetailsGeneralInformationCard } from './ContractDetailsGeneralInformationCard'
import { ContractDetailsNoAccess } from './ContractDetailsNoAccess'
import {
  CONTRACT_DETAILS_ROUTE_CLIENT_ID,
  handleTabChange
} from './ContractDetailsRoute.handlers'
import { ContractProcessingCard } from './ContractProcessingCard'

const TAB_SELECTOR_KEYS: Partial<Record<ValidRoutePath, string>> = {
  [ROUTES.TRUE_PAY_CONTRACT_STANDARD_CHARGES]:
    TestSelectors.pages.ContractDetailsRouteSelectors.tabs
      .standardChargesTabKey,
  [ROUTES.TRUE_PAY_CONTRACT_PROVISIONS]:
    TestSelectors.pages.ContractDetailsRouteSelectors.tabs
      .contractProvisionsTabKey,
  [ROUTES.TRUE_PAY_CONTRACT_MODIFIERS]:
    TestSelectors.pages.ContractDetailsRouteSelectors.tabs.modifiersTabKey
}
interface ContractDetailsRouteProps {
  contractId: string
}

export const ContractDetailsRoute = observer(
  ({ contractId }: ContractDetailsRouteProps) => {
    const routeMatches = useMatches()
    const location = useLocation()
    const { t } = useTypedI18n()
    const { contractsStore } = useStores()
    const contractDetailsStore = contractsStore.getDetailsStore(contractId)

    const tabs = contractDetailsStore.tabs

    // Determine the active tab based on current route
    const currentPath = location.pathname
    const activeTabId = contractDetailsStore.getActiveTab(
      currentPath,
      contractId
    )

    // Load contract details on mount or when contractId changes
    useEffect(() => {
      contractDetailsStore.loadContractDetails()
    }, [contractDetailsStore, contractId])

    // Subscribe to status polling when contract is processing or uploading
    const isContractProcessingOrUploading =
      contractDetailsStore.isContractProcessingOrUploading
    useEffect(() => {
      if (isContractProcessingOrUploading) {
        // Subscribe returns a cleanup function that automatically unsubscribes
        return contractDetailsStore.subscribeToStatusPolling()
      }
    }, [isContractProcessingOrUploading, contractDetailsStore])

    // Navigate to upload page if contract needs upload/reupload
    const shouldNavigateToUpload = contractDetailsStore.shouldNavigateToUpload
    const isLoading = contractDetailsStore.loader.isLoading
    useEffect(() => {
      // Only navigate after data is loaded to prevent using stale cached data
      if (shouldNavigateToUpload && !isLoading) {
        contractDetailsStore.ui.navigate({
          to: ROUTES.TRUE_PAY_CREATE_CONTRACT_WITH_ID,
          params: { contractId },
          replace: true
        })
      }
    }, [shouldNavigateToUpload, isLoading, contractId, contractDetailsStore])

    // Determine breadcrumb label
    const contractName = contractDetailsStore.contractDetails?.contractName
      ? t('routes.truePay.contractDetails.contractId.title', {
          contractName: contractDetailsStore.contractDetails.contractName
        })
      : t('routes.truePay.contractDetails.contractId.titleLoading')

    useEffect(() => {
      // if this is the exact contract details route, redirect to the first visible subroute
      const lastMatch = routeMatches[routeMatches.length - 1]
      const parentRouteId = ROUTES.TRUE_PAY_CONTRACT_DETAILS
      const isParentRoute = lastMatch?.routeId === parentRouteId

      if (isParentRoute && tabs.length > 0) {
        const defaultSubRoute = tabs[0].route
        contractDetailsStore.ui.navigate({
          to: defaultSubRoute,
          params: { contractId },
          replace: true
        })
      }
    }, [routeMatches, tabs, contractId, contractDetailsStore])

    // Check if we're on a tab route or a child of a tab route (like a drawer)
    const lastMatch = routeMatches[routeMatches.length - 1]
    const isTab = tabs.some(tab => lastMatch.routeId === tab.route)
    const isChildOfTab = tabs.some(tab =>
      lastMatch.routeId.startsWith(`${tab.route}/`)
    )

    // If we're not on a tab route or a child of a tab, render the child route directly
    // This handles routes like /create-contract that are siblings to the tabs
    if (!isTab && !isChildOfTab) {
      return <Outlet />
    }

    // If no tabs are visible, show an alert indicating misconfiguration
    if (tabs.length === 0) {
      return <ContractDetailsNoAccess contractId={contractId} />
    }

    return (
      <Page
        breadcrumb={{
          label: contractName,
          navigation: {
            to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
            params: { contractId }
          }
        }}
      >
        <PageContent
          id={CONTRACT_DETAILS_ROUTE_CLIENT_ID}
          testIdKey={
            TestSelectors.pages.ContractDetailsRouteSelectors.containerKey
          }
        >
          <PageContentHeader className="mb-2">
            <PageHeader
              title={
                contractDetailsStore.contractDetails?.contractName
                  ? t('routes.truePay.contractDetails.contractId.title', {
                      contractName:
                        contractDetailsStore.contractDetails.contractName
                    })
                  : t('routes.truePay.contractDetails.contractId.titleLoading')
              }
              instructions={t(
                'routes.truePay.contractDetails.contractId.description'
              )}
              rightSlot={
                <ActivateContractButton
                  contractDetailsStore={contractDetailsStore}
                />
              }
            />
          </PageContentHeader>
          <ContractDetailsGeneralInformationCard store={contractDetailsStore} />
          <Tabs
            selectedKey={activeTabId}
            onSelectionChange={handleTabChange(
              contractDetailsStore,
              contractId
            )}
            className="flex-1 pt-2 pb-2"
          >
            <TabList
              aria-label={
                contractDetailsStore.contractDetails?.contractName
                  ? t('routes.truePay.contractDetails.contractId.title', {
                      contractName:
                        contractDetailsStore.contractDetails.contractName
                    })
                  : t('routes.truePay.contractDetails.contractId.titleLoading')
              }
              variant="underlined"
              testIdKey={
                TestSelectors.pages.ContractDetailsRouteSelectors.tabs
                  .tabListKey
              }
            >
              {tabs.map(tab => (
                <Tab
                  key={tab.route}
                  id={tab.route}
                  variant="underlined"
                  isDisabled={tab.isDisabled}
                  testIdKey={TAB_SELECTOR_KEYS[tab.route]}
                >
                  {t(tab.labelKey)}
                </Tab>
              ))}
            </TabList>
            <TabPanel
              key={activeTabId}
              id={activeTabId}
              className="screen:overflow-auto"
              style={{ height: 'min(42rem, calc(100vh - 100px))' }}
            >
              {contractDetailsStore.isContractProcessingOrUploading ? (
                <ContractProcessingCard
                  isUploading={contractDetailsStore.isContractUploading}
                />
              ) : (
                <Outlet />
              )}
            </TabPanel>
          </Tabs>
        </PageContent>
      </Page>
    )
  }
)
