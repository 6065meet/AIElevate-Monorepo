import { useLocation, useNavigate, useParams } from '@tanstack/react-router'
import { MoreVertical, X } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo, useState } from 'react'
import { Button, Tab, TabList, TabPanel, Tabs } from '@/service-design-system'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { StandardChargeCodeTypeRenderer } from '@/src/components/ui/StandardChargeCodeTypeRenderer'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { useStandardChargesDrawer } from '@/src/routes/true-pay/contract-details/$contractId/standard-charges/route.lazy'
import { SummaryTab } from './SummaryTab/SummaryTab'
import { TopClaimsTab } from './TopClaimsTab/TopClaimsTab'

interface StandardChargeDrawerTab {
  labelKey:
    | 'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.title'
    | 'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.title'
  id: string
  route: string
}

const DRAWER_TABS: StandardChargeDrawerTab[] = [
  {
    labelKey:
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.title',
    id: 'summary',
    route: ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY
  }
  // Hiding Top Claims tab until we have data to show
  // {
  //   labelKey: 'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.topClaims.title',
  //   id: 'top-claims',
  //   route: ROUTES.TRUE_PAY_STANDARD_CHARGE_TOP_CLAIMS
  // }
] as const

export const StandardChargeDrawerLayout = observer(
  function StandardChargeDrawerLayout() {
    const { t } = useTypedI18n()
    const { contractId, standardChargeId } = useParams({ strict: false })
    const location = useLocation()
    const navigate = useNavigate()
    const drawerStore = useStandardChargesDrawer()
    const { contractsStore } = useStores()
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    // Get contract details to access payer information
    const contractDetailsStore = contractId
      ? contractsStore.getDetailsStore(contractId)
      : null
    const payer = contractDetailsStore?.contractDetails?.payerEntity

    // Determine the selected tab based on current pathname
    const selectedTab = useMemo(() => {
      const path = location.pathname
      // Match against the route constants to determine which tab is active
      if (path.includes('/summary')) return 'summary'
      if (path.includes('/top-claims')) return 'top-claims'
      return 'summary'
    }, [location.pathname])

    // Get the charge data from the drawer store
    const charge = drawerStore.data as ContractChargeEntity | null | undefined

    // Effect to fetch charge data if not already in store (e.g., after page refresh)
    // Only depends on IDs and stores, not on the charge data itself to avoid infinite loops
    useEffect(() => {
      const fetchCharge = async () => {
        // Guard: Only fetch if we have the necessary IDs
        if (!standardChargeId || !contractId) {
          return
        }

        // Check if data already exists and matches the current standardChargeId
        // This prevents unnecessary re-fetches when navigating between tabs
        if (drawerStore.data && drawerStore.data.id === standardChargeId) {
          return
        }

        // Fetch charge data when missing or ID mismatch
        setIsLoading(true)
        setError(null)
        try {
          const chargesStore = contractsStore.getChargesStore(contractId)

          // Note: fetchRows returns ALL charges regardless of the parameters
          // The backend doesn't support pagination - it returns the full dataset
          // AG Grid handles client-side pagination/filtering/sorting
          const result = await chargesStore.fetchRows(0, 0)
          const foundCharge = result.rows.find(c => c.id === standardChargeId)

          if (foundCharge) {
            drawerStore.setData(foundCharge)
          } else {
            setError(
              t(
                'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.errors.chargeNotFound'
              )
            )
          }
        } catch (error) {
          console.error('Failed to fetch charge:', error)
          setError(
            t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.errors.loadFailed'
            )
          )
        } finally {
          setIsLoading(false)
        }
      }

      void fetchCharge()
    }, [standardChargeId, contractId, contractsStore, drawerStore, t, charge])

    const handleTabChange = (key: React.Key) => {
      const selectedTabConfig = DRAWER_TABS.find(tab => tab.id === key)
      if (selectedTabConfig && contractId && standardChargeId) {
        navigate({
          to: selectedTabConfig.route,
          params: { contractId, standardChargeId }
        })
      }
    }

    const handleClose = () => {
      // The drawer store will handle navigation via closeRoute
      drawerStore.close()
    }

    if (isLoading) {
      return (
        <div className="flex items-center justify-center h-full text-muted-foreground p-4">
          {t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.loading'
          )}
        </div>
      )
    }

    if (error) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-4 gap-4">
          <p className="text-center">{error}</p>
          <Button
            variant="outline"
            onPress={() => {
              setError(null)
              drawerStore.close()
            }}
          >
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.close'
            )}
          </Button>
        </div>
      )
    }

    // If no charge and not loading/error, show empty state but allow closing
    if (!charge) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-4 gap-4">
          <p className="text-center">
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.errors.noChargeSelected'
            )}
          </p>
          <Button
            variant="outline"
            onPress={() => {
              drawerStore.close()
            }}
          >
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.close'
            )}
          </Button>
        </div>
      )
    }

    return (
      <div className="flex flex-col h-full -m-6 overflow-hidden">
        {/* Header */}
        <div className="pb-4 px-6 pt-6 flex-shrink-0">
          <div className="flex flex-col gap-2">
            {/* First Row: Code Type, Code, Payer with action buttons */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {/* Code Type with icon */}
                <StandardChargeCodeTypeRenderer
                  codeType={charge.codeType}
                  showIcon={true}
                  iconSize={16}
                />

                {/* Separator Dot */}
                <span className="text-muted-foreground">•</span>

                {/* Code */}
                <h2 className="text-lg font-semibold">
                  {charge.code || charge.id}
                </h2>

                {/* Separator Dot */}
                <span className="text-muted-foreground">•</span>

                {/* Payer section with icon and name */}
                {payer && (
                  <ContractPayerNameAndIcon
                    payer={payer}
                    className="text-base font-medium"
                  />
                )}
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1 flex-shrink-0">
                {/* Hiding meatball menu until it's needed */}
                {false && (
                  <Button
                    variant="ghost"
                    size="icon"
                    iconAfter={<MoreVertical className="h-4 w-4" />}
                    onPress={() => {
                      // TODO: Implement menu actions
                    }}
                    aria-label={t(
                      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.moreOptions'
                    )}
                  />
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  iconAfter={<X className="h-4 w-4" />}
                  onPress={handleClose}
                  aria-label={t(
                    'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.close'
                  )}
                />
              </div>
            </div>

            {/* Second Row: Description */}
            {charge.description && (
              <p className="text-sm text-muted-foreground">
                {charge.description}
              </p>
            )}
          </div>
        </div>

        {/* Divider */}
        <hr className="border-t border-border flex-shrink-0" />

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pt-4 px-6 pb-6">
          {/* Tabs */}
          <Tabs
            selectedKey={selectedTab}
            onSelectionChange={handleTabChange}
            className="flex-1 flex flex-col overflow-hidden -mx-6"
          >
            <TabList
              aria-label={t(
                'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.ariaLabels.standardChargeDetails'
              )}
              variant="underlined"
              className="border-b border-border px-6"
            >
              {DRAWER_TABS.map(tab => (
                <Tab key={tab.id} id={tab.id} variant="underlined">
                  {t(tab.labelKey)}
                </Tab>
              ))}
            </TabList>
            {DRAWER_TABS.map(tab => (
              <TabPanel
                key={tab.id}
                id={tab.id}
                className="flex-1 overflow-auto px-6"
              >
                {tab.id === 'summary' ? (
                  <SummaryTab charge={charge} />
                ) : (
                  <TopClaimsTab />
                )}
              </TabPanel>
            ))}
          </Tabs>
        </div>
      </div>
    )
  }
)
