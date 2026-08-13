import { Outlet } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext, useContext, useEffect } from 'react'
import { Button, Heading } from '@/service-design-system'
import {
  DrawerCloseBar,
  DrawerCloseButton,
  DrawerContainer,
  DrawerContent,
  DrawerFooter
} from '@/src/components/ui/DrawerLayout'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { CreateOrganizationStore } from '@/src/stores/EhrConnectionStore/CreateOrganizationStore'
import OrganizationSteps from '../OrganizationSteps'
import {
  getNextButtonLabel,
  handleBack,
  handleClose,
  handleDrawerOpen,
  handleLeave,
  handleModeChange,
  handleNext,
  handleTestConnection,
  isNextDisabled
} from './CreateOrganizationDrawerLayout.handlers'

const TRANS_BASE = 'routes.ehrConnection.createOrganization' as const
const TRANS_BASE_STEPS = `${TRANS_BASE}.steps` as const
const TRANS_BASE_UNSAVED =
  'routes.ehrConnection.organization.create.unsavedChanges' as const

type CreateMode = 'create' | 'connect' | 'confirm'

interface CreateOrganizationDrawerLayoutProps {
  mode: CreateMode
}

interface CreateOrganizationDrawerContextValue {
  createOrganizationStore: CreateOrganizationStore
  mode: 'create' // Always create mode for this context
}

const CreateOrganizationDrawerContext =
  createContext<CreateOrganizationDrawerContextValue | null>(null)

/**
 * Get the create drawer context
 * Returns null if not within CreateOrganizationDrawerLayout
 */
export function useCreateOrganizationDrawerContext() {
  return useContext(CreateOrganizationDrawerContext)
}

/**
 * Main layout component for the create organization drawer
 * Handles routing between wizard steps
 */
export const CreateOrganizationDrawerLayout = observer(
  function CreateOrganizationDrawerLayout({
    mode
  }: CreateOrganizationDrawerLayoutProps) {
    const { t } = useTypedI18n()
    const { ehrConnectionStore } = useStores()
    const createStore = ehrConnectionStore.createOrganizationStore

    const contextValue: CreateOrganizationDrawerContextValue = {
      createOrganizationStore: createStore,
      mode: 'create'
    }

    // Reset wizard state when drawer is opened
    useEffect(() => {
      handleDrawerOpen(ehrConnectionStore)()
    }, [ehrConnectionStore])

    // Reset connection test state when leaving connect step
    useEffect(handleModeChange(ehrConnectionStore, mode), [
      mode,
      ehrConnectionStore
    ])

    const showTestConnectionButton =
      mode === 'connect' && !createStore.connectionTestSuccess
    return (
      <CreateOrganizationDrawerContext.Provider value={contextValue}>
        <DrawerContainer>
          {/* Close button bar */}
          <DrawerCloseBar>
            <DrawerCloseButton
              onPress={handleClose(ehrConnectionStore)}
              isDisabled={createStore.isSubmitting}
            />
          </DrawerCloseBar>

          {/* Header with step indicator */}
          <div className="pt-6 pb-4 px-6 border-b border-border">
            <OrganizationSteps
              currentStep={mode}
              isEdit={false}
              testIdKey="create-organization-steps"
            />
            <Heading level={2} variant="h4" className="mt-4 mb-1">
              {t(`${TRANS_BASE_STEPS}.${mode}.title`)}
            </Heading>
            <p className="text-sm text-muted-foreground">
              {t(`${TRANS_BASE_STEPS}.${mode}.description`)}
            </p>
          </div>

          {/* Content (Outlet for child routes) */}
          <DrawerContent>
            <Outlet />
          </DrawerContent>

          {/* Footer with navigation buttons */}
          <DrawerFooter className="flex justify-between gap-2">
            {mode !== 'create' && (
              <Button
                variant="outline"
                onPress={handleBack(ehrConnectionStore, mode)}
                aria-label={t('common.labels.back')}
                iconBefore={<StandardIcon type="previous" />}
              >
                {t('common.labels.back')}
              </Button>
            )}
            <Button
              className="ml-auto"
              onPress={
                showTestConnectionButton
                  ? handleTestConnection(ehrConnectionStore)
                  : handleNext(ehrConnectionStore, mode)
              }
              isDisabled={isNextDisabled(ehrConnectionStore, mode)}
              aria-label={getNextButtonLabel(ehrConnectionStore, mode)}
              iconAfter={
                showTestConnectionButton ? undefined : (
                  <StandardIcon type="next" />
                )
              }
            >
              {getNextButtonLabel(ehrConnectionStore, mode)}
            </Button>
          </DrawerFooter>
        </DrawerContainer>

        {/* Navigation guard - protects all wizard steps */}
        <UnsavedChangesPrompt
          hasUnsavedChanges={createStore.shouldBlockNavigation}
          suppressPrompt={createStore.isSubmitting}
          onLeave={handleLeave(ehrConnectionStore)}
          // Allow navigation between wizard steps
          allowedRoutes={[
            ROUTES.EHR_CONNECTION_CREATE,
            ROUTES.EHR_CONNECTION_CREATE_CONNECT,
            ROUTES.EHR_CONNECTION_CREATE_CONFIRM
          ]}
          title={t(`${TRANS_BASE_UNSAVED}.title`)}
          message={t(`${TRANS_BASE_UNSAVED}.message`)}
          confirmButtonLabel={t(`${TRANS_BASE_UNSAVED}.discard`)}
          cancelButtonLabel={t('common.labels.cancel')}
        />
      </CreateOrganizationDrawerContext.Provider>
    )
  }
)
