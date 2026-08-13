import { Outlet, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { createContext, useContext, useEffect } from 'react'
import { match } from 'ts-pattern'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { Button, Heading, Paragraph } from '@/service-design-system'
import {
  DrawerCloseBar,
  DrawerCloseButton,
  DrawerContainer,
  DrawerContent,
  DrawerFooter
} from '@/src/components/ui/DrawerLayout'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { CreateOrganizationStore } from '@/src/stores/EhrConnectionStore/CreateOrganizationStore'
import OrganizationSteps from '../OrganizationSteps'
import {
  getFooterButtonConfig,
  handleBack,
  handleClose,
  handleLeave,
  handleModeChange
} from './CreateOrganizationDrawerLayout.handlers'

const TRANS_BASE = 'routes.ehrConnection.2.createOrganization' as const
const TRANS_BASE_STEPS = `${TRANS_BASE}.steps` as const
const TRANS_BASE_UNSAVED =
  'routes.ehrConnection.2.organization.create.unsavedChanges' as const

type CreateMode = 'create' | 'connect' | 'file-share' | 'confirm'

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

    const navigate = useNavigate()

    // Redirect to step 1 if a later step is loaded without wizard state
    // (e.g. direct URL load, page refresh on step 2+)
    // Suppressed while confirm-step inline editing is active: field changes
    // temporarily make canProceedFromCreate false and must not trigger a redirect.
    useEffect(() => {
      if (
        mode !== 'create' &&
        !createStore.canProceedFromCreate &&
        !createStore.effectiveConfirmEditingSection
      ) {
        navigate({ to: '/ehr-connection/2/organization/create', replace: true })
      }
    }, [
      mode,
      createStore.canProceedFromCreate,
      createStore.effectiveConfirmEditingSection,
      navigate
    ])

    // Reset connection test state when leaving connect step
    useEffect(handleModeChange(ehrConnectionStore, mode), [
      mode,
      ehrConnectionStore
    ])

    // Suppress rendering the wrong step's content before the redirect fires
    if (
      mode !== 'create' &&
      !createStore.canProceedFromCreate &&
      !createStore.effectiveConfirmEditingSection
    ) {
      return null
    }

    const footerConfig = getFooterButtonConfig(ehrConnectionStore, mode)

    const footerIconBefore = match(footerConfig.variant)
      .with('test-retry', () => <StandardIcon type="retry" />)
      .with('complete-setup', () => <StandardIcon type="check" />)
      .with('update', () => <StandardIcon type="save" />)
      .with('updating', () => <StandardIcon type="save" />)
      .otherwise(() => undefined)

    const footerIconAfter =
      footerConfig.variant === 'next' ? <StandardIcon type="next" /> : undefined

    const primaryButtonTestIdKey = match(footerConfig.variant)
      .with(
        'next',
        () => EhrConnectionRouteSelectors.editOrganizationModal.buttons.next
      )
      .with(
        'test-connection',
        () =>
          EhrConnectionRouteSelectors.editOrganizationModal.buttons
            .testConnection
      )
      .with(
        'test-retry',
        () => EhrConnectionRouteSelectors.editOrganizationModal.buttons.tryAgain
      )
      .with(
        'complete-setup',
        () =>
          EhrConnectionRouteSelectors.editOrganizationModal.buttons
            .completeSetup
      )
      .with(
        'update',
        () => EhrConnectionRouteSelectors.editOrganizationModal.buttons.update
      )
      .with(
        'updating',
        () => EhrConnectionRouteSelectors.editOrganizationModal.buttons.update
      )
      .exhaustive()

    const { headingTestId, descriptionTestId, headingText, descriptionText } =
      match(mode)
        .with('create', () => ({
          headingTestId:
            EhrConnectionRouteSelectors.editOrganizationModal.create.title,
          descriptionTestId:
            EhrConnectionRouteSelectors.editOrganizationModal.create
              .description,
          headingText: t(`${TRANS_BASE_STEPS}.create.title`),
          descriptionText: t(`${TRANS_BASE_STEPS}.create.description`)
        }))
        .with('connect', () =>
          createStore.requiresApiConnectionStep
            ? {
                headingTestId:
                  EhrConnectionRouteSelectors.editOrganizationModal.apiConnect
                    .connectFormTitle,
                descriptionTestId:
                  EhrConnectionRouteSelectors.editOrganizationModal.apiConnect
                    .description,
                headingText: t(`${TRANS_BASE_STEPS}.apiConnect.formTitle`, {
                  vendor: createStore.selectedVendorName
                }),
                descriptionText: t(`${TRANS_BASE_STEPS}.apiConnect.description`)
              }
            : {
                headingTestId:
                  EhrConnectionRouteSelectors.editOrganizationModal.connect
                    .connectFormTitle,
                descriptionTestId:
                  EhrConnectionRouteSelectors.editOrganizationModal.connect
                    .description,
                headingText: t(`${TRANS_BASE_STEPS}.connect.formTitle`, {
                  vendor: createStore.selectedVendorName
                }),
                descriptionText: t(`${TRANS_BASE_STEPS}.connect.description`)
              }
        )
        .with('file-share', () => ({
          headingTestId:
            EhrConnectionRouteSelectors.editOrganizationModal.fileShare
              .formTitle,
          descriptionTestId:
            EhrConnectionRouteSelectors.editOrganizationModal.fileShare
              .description,
          headingText: t(`${TRANS_BASE_STEPS}.file-share.formTitle`, {
            system: createStore.selectedVendorName
          }),
          descriptionText: t(`${TRANS_BASE_STEPS}.file-share.description`, {
            system: createStore.selectedVendorName
          })
        }))
        .with('confirm', () => ({
          headingTestId:
            EhrConnectionRouteSelectors.editOrganizationModal.confirm.formTitle,
          descriptionTestId:
            EhrConnectionRouteSelectors.editOrganizationModal.confirm
              .description,
          headingText: t(`${TRANS_BASE_STEPS}.confirm.title`),
          descriptionText: t(`${TRANS_BASE_STEPS}.confirm.description`)
        }))
        .exhaustive()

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
            <div className="flex items-start justify-between gap-4 mb-6">
              <OrganizationSteps
                currentStep={mode}
                isEdit={false}
                showFileShareStep={
                  mode !== 'create' && createStore.requiresFileShareStep
                }
                connectStepTitleKey={
                  createStore.requiresApiConnectionStep
                    ? (`${TRANS_BASE_STEPS}.apiConnect.title` as const)
                    : undefined
                }
                testIdKey="create-organization-steps"
              />
            </div>
            <Heading
              level={2}
              variant="h4"
              className="mt-4 mb-1"
              testIdKey={headingTestId}
            >
              {headingText}
            </Heading>
            <Paragraph
              tone="muted"
              testIdKey={descriptionTestId}
              variant="sub-text"
            >
              {descriptionText}
            </Paragraph>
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
                testIdKey={
                  EhrConnectionRouteSelectors.editOrganizationModal.buttons.back
                }
              >
                {t('common.labels.back')}
              </Button>
            )}
            <Button
              className="ml-auto"
              onPress={footerConfig.onPress}
              isDisabled={footerConfig.isDisabled}
              aria-label={footerConfig.label}
              iconBefore={footerIconBefore}
              iconAfter={footerIconAfter}
              testIdKey={primaryButtonTestIdKey}
            >
              {footerConfig.label}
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
            '/ehr-connection/2/organization/create',
            '/ehr-connection/2/organization/create/connect',
            '/ehr-connection/2/organization/create/file-share',
            '/ehr-connection/2/organization/create/confirm'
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
