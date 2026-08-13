import { Outlet, useParams, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext, useContext, useEffect, useId, useMemo } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Tab, TabList, TabPanel, Tabs } from '@/service-design-system'
import { DrawerContainer } from '@/src/components/ui/DrawerLayout'
import { Loader } from '@/src/components/ui/Loader'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  StandardChargeDetailStore,
  StandardChargeDetailStoreOptions
} from '@/src/stores/StandardChargeDetailStore'
import { EditTab } from './EditTab/EditTab'
import {
  DrawerHeader,
  EmptyState,
  LoadingState
} from './StandardChargeDrawerLayout.components'
import type { StandardChargeTab } from './StandardChargeDrawerLayout.constants'
import {
  handleCancelEdit,
  handleLeave,
  handleSaveEdit,
  handleTabChange
} from './StandardChargeDrawerLayout.handlers'
import {
  useChargesStore,
  useDrawerStore
} from './StandardChargeDrawerLayout.hooks'
import { TRANSLATION_KEYS } from './StandardChargeDrawerLayout.utils'

/**
 * Context to provide detail store to child routes
 */
const StandardChargeDetailStoreContext =
  createContext<StandardChargeDetailStore | null>(null)

/**
 * Hook to access the detail store from child routes
 */
export function useStandardChargeDetailStore() {
  const store = useContext(StandardChargeDetailStoreContext)
  if (!store) {
    throw new Error(
      'useStandardChargeDetailStore must be used within StandardChargeDrawerLayout'
    )
  }
  return store
}

interface StandardChargeDrawerLayoutProps {
  /**
   * The mode for the drawer - determines behavior (view, edit, create, or duplicate)
   */
  mode: StandardChargeDetailStoreOptions['mode']
  /**
   * The current tab to display
   */
  tab?: StandardChargeTab
}

export const StandardChargeDrawerLayout = observer(
  function StandardChargeDrawerLayout({
    mode,
    tab
  }: StandardChargeDrawerLayoutProps) {
    const { t } = useTypedI18n()
    const { rootStore } = useStores()
    const { contractId, standardChargeId } = useParams({ strict: false })
    const search = useSearch({ strict: false }) as { returnTo?: string }
    const returnTo = search?.returnTo
    const formId = useId()

    // Create detail store once - only recreate if IDs change
    // Mode changes are handled by setMode() to avoid jumping/reloading
    const detailStore = useMemo(
      () =>
        rootStore.createStandardChargeDetailStore({
          mode,
          contractId,
          standardChargeId
        }),
      [rootStore, contractId, standardChargeId]
    )

    // Update mode when it changes (e.g., view -> edit transition)
    useEffect(() => {
      if (detailStore.mode !== mode) {
        detailStore.setMode(mode)
      }
    }, [detailStore, mode])

    useEffect(() => {
      // On mount, explicitly set returnTo, whether or not it is in the url - undefined is an acceptable value and indicates no returnTo route
      detailStore.setReturnTo(returnTo)
    }, [])

    useEffect(() => {
      // Update returnTo when it changes (only set it when present in URL, don't clear it)
      if (returnTo && detailStore.returnTo !== returnTo) {
        detailStore.setReturnTo(returnTo)
        return
      }
    }, [detailStore, returnTo])

    // Get drawer store and context info
    const { drawerStore, DRAWER_TABS } = useDrawerStore(contractId)

    // Get charges store and mode states
    const { chargesStore } = useChargesStore()

    // Get charge data from detail store
    const charge = detailStore.charge

    // Load charge data when standardChargeId changes (for view/edit/duplicate modes)
    // Also reload when entering duplicate mode to ensure charge is available
    useEffect(() => {
      if (!detailStore.isCreateMode && standardChargeId) {
        void detailStore.loadCharge(standardChargeId, contractId)
      }
    }, [detailStore, standardChargeId, contractId, detailStore.isDuplicateMode])

    // Render empty state (only if drawer is open but no charge ID provided)
    if (!charge && !detailStore.isCreateMode && !standardChargeId) {
      return <EmptyState drawerStore={drawerStore} t={t} />
    }

    return (
      <StandardChargeDetailStoreContext.Provider value={detailStore}>
        <DrawerContainer
          className="overflow-hidden"
          data-testid={
            TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
              .containerKey
          }
        >
          {/* Header */}
          <div className="pb-4 px-6 pt-6 flex-shrink-0">
            <div className="flex flex-col gap-2">
              <DrawerHeader
                isCreateMode={detailStore.isCreateMode}
                isDuplicateMode={detailStore.isDuplicateMode}
                isEditMode={detailStore.isEditMode}
                drawerStore={drawerStore}
                detailStore={detailStore}
                isLoading={detailStore.isLoading}
                hasError={!!detailStore.loadError}
                currentTab={tab}
              />
            </div>
          </div>

          {/* Divider */}
          <hr className="border-t border-border flex-shrink-0" />

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            <Loader
              stores={detailStore.loader}
              loadingComponent={<LoadingState />}
            >
              {renderContent()}
            </Loader>
          </div>
        </DrawerContainer>

        {/* Unsaved Changes Prompt for browser navigation/refresh */}
        <UnsavedChangesPrompt
          hasUnsavedChanges={detailStore.hasUnsavedChanges}
          shouldBlock={() => detailStore.hasUnsavedChanges}
          onLeave={handleLeave(detailStore)}
          title={t(TRANSLATION_KEYS.UNSAVED_CHANGES_TITLE)}
          message={t(TRANSLATION_KEYS.UNSAVED_CHANGES_MESSAGE)}
          confirmButtonLabel={t(TRANSLATION_KEYS.UNSAVED_CHANGES_DISCARD)}
          cancelButtonLabel={t(TRANSLATION_KEYS.CANCEL)}
        />
      </StandardChargeDetailStoreContext.Provider>
    )

    /**
     * Renders the appropriate content based on current mode and state
     */
    function renderContent() {
      // Show edit form if in edit, create, or duplicate mode
      if (
        (detailStore.isEditMode ||
          detailStore.isCreateMode ||
          detailStore.isDuplicateMode) &&
        chargesStore
      ) {
        return (
          <EditTab
            id={formId}
            detailStore={detailStore}
            onSave={handleSaveEdit(
              detailStore,
              drawerStore,
              chargesStore,
              formId
            )}
            onCancel={handleCancelEdit(detailStore, drawerStore, chargesStore)}
          />
        )
      }

      // Show tabs if viewing an existing charge
      if (charge && chargesStore) {
        return (
          <Tabs
            selectedKey={tab || DRAWER_TABS[0].id}
            onSelectionChange={handleTabChange(
              DRAWER_TABS,
              chargesStore,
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
              {DRAWER_TABS.map(tabConfig => (
                <Tab key={tabConfig.id} id={tabConfig.id} variant="underlined">
                  {t(tabConfig.labelKey)}
                </Tab>
              ))}
            </TabList>
            <TabPanel
              key={tab}
              id={tab}
              className="flex-1 overflow-auto px-6 py-4"
            >
              <Outlet />
            </TabPanel>
          </Tabs>
        )
      }

      return null
    }
  }
)
