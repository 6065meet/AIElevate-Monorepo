import {
  useLocation,
  useMatches,
  useNavigate,
  useParams
} from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Tab,
  TabList,
  TabPanel,
  Tabs,
  useDialogContext
} from '@/service-design-system'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { EditTab } from './EditTab/EditTab'
import {
  DrawerHeader,
  EmptyState,
  ErrorState,
  LoadingState
} from './StandardChargeDrawerLayout.components'
import {
  useAutoEnterCreateMode,
  useAutoEnterDuplicateMode,
  useChargeFetcher,
  useChargeNavigationCleanup,
  useDrawerCloseHandler,
  useDrawerStateCleanup
} from './StandardChargeDrawerLayout.effects'
import {
  handleCancelEdit,
  handleSaveEdit,
  handleTabChange
} from './StandardChargeDrawerLayout.handlers'
import {
  useChargesStore,
  useDrawerStore,
  useNavigationBlocker,
  useSelectedTab
} from './StandardChargeDrawerLayout.hooks'
import {
  hasUnsavedChanges,
  TRANSLATION_KEYS
} from './StandardChargeDrawerLayout.utils'
import { SummaryTab } from './SummaryTab/SummaryTab'
import { TopClaimsTab } from './TopClaimsTab/TopClaimsTab'

export const StandardChargeDrawerLayout = observer(
  function StandardChargeDrawerLayout() {
    const { t } = useTypedI18n()
    const { toast } = useToast()
    const { showConfirm } = useDialogContext()
    const { contractId, standardChargeId } = useParams({ strict: false })
    const location = useLocation()
    const matches = useMatches()
    const navigate = useNavigate()

    // Get drawer store and context info
    const { drawerStore, isContractContext, DRAWER_TABS } = useDrawerStore()

    // Get charges store and mode states
    const { chargesStore, isEditMode, isCreateMode, isDuplicateMode } =
      useChargesStore(contractId, isContractContext)

    // Get charge data
    const charge = drawerStore.data

    // Get selected tab
    const selectedTab = useSelectedTab(location.pathname)

    // Set up drawer close handler
    useDrawerCloseHandler(drawerStore, chargesStore, showConfirm)

    // Fetch charge data if needed (handles page refresh)
    const { isLoading, error, setError } = useChargeFetcher(
      standardChargeId,
      contractId,
      drawerStore,
      chargesStore,
      isCreateMode,
      isContractContext,
      location.pathname
    )

    // Clean up state when drawer closes
    useDrawerStateCleanup(drawerStore.isOpen, setError)

    // Exit edit mode when navigating to different charge
    useChargeNavigationCleanup(chargesStore, standardChargeId)

    // Auto-enter create mode on "new" route
    useAutoEnterCreateMode(matches, chargesStore, isContractContext, contractId)

    // Auto-enter duplicate mode on "duplicate" route
    useAutoEnterDuplicateMode(matches, chargesStore, isContractContext, charge)

    // Navigation blocker logic
    const { shouldBlockNavigation, handleLeave } =
      useNavigationBlocker(chargesStore)

    // Render loading state
    if (isLoading) {
      return <LoadingState t={t} />
    }

    // Render error state
    if (error) {
      return (
        <ErrorState
          error={error}
          drawerStore={drawerStore}
          setError={setError}
          t={t}
        />
      )
    }

    // Render empty state
    if (!charge && !isCreateMode) {
      return <EmptyState drawerStore={drawerStore} t={t} />
    }

    return (
      <>
        <div
          className="flex flex-col h-full -mx-6 -mt-6 mb-0 overflow-hidden"
          data-testid={
            TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
              .containerKey
          }
        >
          {/* Header */}
          <div className="pb-4 px-6 pt-6 flex-shrink-0">
            <div className="flex flex-col gap-2">
              <DrawerHeader
                isCreateMode={isCreateMode}
                isDuplicateMode={isDuplicateMode}
                isEditMode={isEditMode}
                charge={charge}
                chargesStore={chargesStore}
                drawerStore={drawerStore}
                showConfirm={showConfirm}
                t={t}
              />
            </div>
          </div>

          {/* Divider */}
          <hr className="border-t border-border flex-shrink-0" />

          {/* Content */}
          <div className="flex-1 overflow-y-auto">{renderContent()}</div>
        </div>

        {/* Unsaved Changes Prompt for browser navigation/refresh */}
        <UnsavedChangesPrompt
          hasUnsavedChanges={hasUnsavedChanges(chargesStore)}
          shouldBlock={shouldBlockNavigation}
          onLeave={handleLeave}
          title={t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE)}
          message={t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE)}
          confirmButtonLabel={t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD)}
          cancelButtonLabel={t(TRANSLATION_KEYS.CANCEL)}
        />
      </>
    )

    /**
     * Renders the appropriate content based on current mode and state
     */
    function renderContent() {
      // Show edit form if in edit or create mode
      if ((isEditMode || isCreateMode) && chargesStore) {
        return (
          <EditTab
            chargesStore={chargesStore}
            onSave={() => handleSaveEdit(chargesStore, drawerStore, toast)}
            onCancel={() =>
              handleCancelEdit(chargesStore, drawerStore, showConfirm)
            }
          />
        )
      }

      // Show tabs if viewing an existing charge
      if (charge) {
        return (
          <Tabs
            selectedKey={selectedTab}
            onSelectionChange={handleTabChange(
              DRAWER_TABS,
              navigate,
              contractId,
              standardChargeId
            )}
            className="flex-1 flex flex-col overflow-hidden h-full"
          >
            <TabList
              aria-label={t(
                'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.ariaLabels.standardChargeDetails'
              )}
              variant="underlined"
              className="border-b border-border px-6 flex-shrink-0"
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
                className="flex-1 overflow-auto px-6 py-4"
              >
                {tab.id === 'summary' ? (
                  <SummaryTab charge={charge} />
                ) : (
                  <TopClaimsTab />
                )}
              </TabPanel>
            ))}
          </Tabs>
        )
      }

      return null
    }
  }
)
