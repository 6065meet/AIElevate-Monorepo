import { Outlet } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext, useContext, useEffect } from 'react'
import { Button, Heading } from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { CreateOrganizationStore } from '@/src/stores/EhrConnectionStore/CreateOrganizationStore'
import { focusOnFirstInvalidControl } from '@/src/utils/focusFieldValidation'
import OrganizationSteps from '../OrganizationSteps'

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
    const { toast } = useToast()
    const { ehrConnectionStore } = useStores()
    const createStore = ehrConnectionStore.createOrganizationStore

    const contextValue: CreateOrganizationDrawerContextValue = {
      createOrganizationStore: createStore,
      mode: 'create'
    }

    // Reset completion state when drawer is first opened
    useEffect(() => {
      createStore.resetCompletion()
    }, [createStore])

    // Reset connection test state when leaving connect step
    useEffect(() => {
      return () => {
        if (mode === 'connect') {
          createStore.databaseFormStore.resetConnectionTest()
        }
      }
    }, [mode, createStore.databaseFormStore])

    const handleBack = () => {
      if (mode === 'connect') {
        ehrConnectionStore.ui.navigate({
          to: ROUTES.EHR_CONNECTION_CREATE,
          replace: false
        })
      } else if (mode === 'confirm') {
        ehrConnectionStore.ui.navigate({
          to: ROUTES.EHR_CONNECTION_CREATE_CONNECT,
          replace: false
        })
      }
    }

    const handleNext = async () => {
      if (mode === 'create') {
        // Validate details form before proceeding (with translated field labels)
        const isValid = createStore.detailsFormStore.validateAll()
        if (!isValid) {
          // Focus the first invalid control after React updates the DOM
          // Using setTimeout to ensure MobX observable changes have triggered re-render
          setTimeout(() => {
            focusOnFirstInvalidControl('.flex-1.overflow-auto')
          }, 0)
          return // Don't proceed if validation fails
        }

        // Navigate to connect step
        ehrConnectionStore.ui.navigate({
          to: ROUTES.EHR_CONNECTION_CREATE_CONNECT,
          replace: false
        })
      } else if (mode === 'connect') {
        // Navigate to confirm step (connection test success is already checked)
        ehrConnectionStore.ui.navigate({
          to: ROUTES.EHR_CONNECTION_CREATE_CONFIRM,
          replace: false
        })
      } else if (mode === 'confirm') {
        // Submit the organization
        try {
          // Get organization name before submit for toast message
          const organizationName = createStore.organizationData?.name || ''

          await createStore.submit()

          // Show success toast
          toast({
            title: t(
              'routes.ehrConnection.createOrganization.steps.confirm.success.title'
            ),
            description: (
              <TypedTrans
                i18nKey="routes.ehrConnection.createOrganization.steps.confirm.success.description"
                values={{
                  name: organizationName
                }}
              />
            ),
            variant: 'success',
            testIdKey: 'ehr-org-saved'
          })

          // Close drawer and navigate to main route
          ehrConnectionStore.createDrawerStore.close()
          ehrConnectionStore.ui.navigate({
            to: ROUTES.EHR_CONNECTION,
            replace: false
          })
        } catch (error) {
          ehrConnectionStore.logger.error('Failed to create organization', {
            error
          })
        }
      }
    }

    const handleTestConnection = async () => {
      // Test the connection
      const success = await createStore.databaseFormStore.testConnection()

      // If validation failed, focus the first invalid control after React updates the DOM
      if (
        !success &&
        createStore.databaseFormStore.form.errors &&
        Object.keys(createStore.databaseFormStore.form.errors).length > 0
      ) {
        // Using setTimeout to ensure MobX observable changes have triggered re-render
        setTimeout(() => {
          focusOnFirstInvalidControl('.flex-1.overflow-auto')
        }, 0)
      }
    }

    const getNextButtonLabel = () => {
      if (mode === 'connect') {
        // Show "Test Connection" until test succeeds
        if (!createStore.connectionTestSuccess) {
          return t('common.labels.testConnection')
        }
        // Show "Next" after successful test
        return t('common.labels.next')
      }
      if (mode === 'confirm') {
        return t('common.labels.completeSetup')
      }
      return t('common.labels.next')
    }

    const isNextDisabled = () => {
      // Disable during loading/saving operations
      if (createStore.isSubmitting) {
        return true
      }
      // Disable during connection test
      if (mode === 'connect' && createStore.databaseFormStore.isTesting) {
        return true
      }
      return false
    }

    const handleLeave = () => {
      createStore.reset()
      createStore.resetCompletion()
    }
    const showTestConnectionButton =
      mode === 'connect' && !createStore.connectionTestSuccess
    return (
      <CreateOrganizationDrawerContext.Provider value={contextValue}>
        <div className="flex flex-col h-full">
          {/* Header with step indicator */}
          <div className="pt-6 pb-4 border-b border-border">
            <div className="flex items-start justify-between gap-4 mb-6">
              <OrganizationSteps
                currentStep={mode}
                isEdit={false}
                testIdKey="create-organization-steps"
              />
              <Button
                variant="ghost"
                size="icon"
                iconAfter={<StandardIcon type="close" />}
                onPress={() => ehrConnectionStore.createDrawerStore.close()}
                aria-label={t('common.labels.close')}
                className="flex-shrink-0"
              />
            </div>
            <Heading level={2} variant="h4" className="mt-4 mb-1">
              {t(`routes.ehrConnection.createOrganization.steps.${mode}.title`)}
            </Heading>
            <p className="text-sm text-muted-foreground">
              {t(
                `routes.ehrConnection.createOrganization.steps.${mode}.description`
              )}
            </p>
          </div>

          {/* Content (Outlet for child routes) */}
          <div className="flex-1 screen:overflow-auto px-1">
            <Outlet />
          </div>

          {/* Footer with navigation buttons */}
          <div className="flex justify-between gap-2 py-6 border-t border-border">
            {mode !== 'create' && (
              <Button
                variant="outline"
                onPress={handleBack}
                aria-label={t('common.labels.previous')}
                iconBefore={<StandardIcon type="previous" />}
              >
                {t('common.labels.previous')}
              </Button>
            )}
            <Button
              className="ml-auto"
              onPress={
                showTestConnectionButton ? handleTestConnection : handleNext
              }
              isDisabled={isNextDisabled()}
              aria-label={getNextButtonLabel()}
              iconAfter={
                showTestConnectionButton ? undefined : (
                  <StandardIcon type="next" />
                )
              }
            >
              {getNextButtonLabel()}
            </Button>
          </div>
        </div>

        {/* Navigation guard - protects all wizard steps */}
        <UnsavedChangesPrompt
          hasUnsavedChanges={createStore.hasUnsavedChanges}
          onLeave={handleLeave}
          // Allow navigation between wizard steps
          allowedRoutes={[
            ROUTES.EHR_CONNECTION_CREATE,
            ROUTES.EHR_CONNECTION_CREATE_CONNECT,
            ROUTES.EHR_CONNECTION_CREATE_CONFIRM
          ]}
          title={t(
            'routes.ehrConnection.editOrganization.unsavedChanges.title'
          )}
          message={t(
            'routes.ehrConnection.editOrganization.unsavedChanges.message'
          )}
          confirmButtonLabel={t(
            'routes.ehrConnection.editOrganization.unsavedChanges.discard'
          )}
          cancelButtonLabel={t('common.labels.cancel')}
        />
      </CreateOrganizationDrawerContext.Provider>
    )
  }
)
