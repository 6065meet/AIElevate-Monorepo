import type { QueryClient, UseMutationResult } from '@tanstack/react-query'
import type {
  MakeRouteMatchUnion,
  RegisteredRouter
} from '@tanstack/react-router'
import type { RowClickedEvent } from 'ag-grid-community'
import { action } from 'mobx'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { ROUTES } from '@/src/config/routeConstants'
import type {
  EhrConnectionRowData,
  EhrConnectionStore
} from '@/src/stores/EhrConnectionStore'
import type { OrganizationFilterStore } from '@/src/stores/OrganizationFilterStore'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'

type ToastFunction = (options: {
  title: string
  description: string | React.ReactElement
  variant?: 'default' | 'success' | 'destructive'
  testIdKey?: string
}) => void

/**
 * Handles route-based modal and drawer management
 * - Create routes open create drawer (new flow)
 * - Test routes open modal (legacy behavior)
 * - Edit routes open edit drawer (new flow)
 */
export const handleRouteBasedModalManagement = action(
  (
    ehrConnectionStore: EhrConnectionStore,
    matches: Array<MakeRouteMatchUnion<RegisteredRouter>>,
    isOnboarding: boolean
  ) => {
    if (isOnboarding) return

    // Check for create routes - use create drawer
    const createMatch = matches.find(
      match =>
        match.routeId === ROUTES.EHR_CONNECTION_CREATE ||
        match.routeId === ROUTES.EHR_CONNECTION_CREATE_CONNECT ||
        match.routeId === ROUTES.EHR_CONNECTION_CREATE_CONFIRM
    )

    if (createMatch) {
      // Open create drawer
      ehrConnectionStore.createDrawerStore.open()
      return
    }

    const testMatch = matches.find(
      match => match.routeId === ROUTES.EHR_CONNECTION_TEST
    )

    if (testMatch) {
      const organizationId = (
        testMatch.params as Record<string, string | undefined>
      )?.organizationId

      if (organizationId) {
        const organization = ehrConnectionStore.rowData?.find(
          org => org.id === organizationId
        )

        if (organization) {
          ehrConnectionStore.openTestModal(organization)
        }
      }
      return
    }

    // Check for edit route
    const editMatch = matches.find(
      match => match.routeId === ROUTES.EHR_CONNECTION_EDIT
    )

    if (editMatch) {
      const organizationId = (
        editMatch.params as Record<string, string | undefined>
      )?.organizationId

      if (organizationId) {
        const organization = ehrConnectionStore.rowData?.find(
          org => org.id === organizationId
        )

        if (organization) {
          // Use drawer instead of modal for edit flow
          ehrConnectionStore.drawerStore.setData(organization).open()
        }
      }
      return
    }

    const isOnMainRoute = matches.some(
      match => match.routeId === ROUTES.EHR_CONNECTION
    )

    if (isOnMainRoute && ehrConnectionStore.isOrganizationModalOpen) {
      ehrConnectionStore.closeOrganizationModal()
    }
  }
)

/**
 * Handler for editing an organization
 */
export const handleEdit = action(
  (ehrConnectionStore: EhrConnectionStore, isOnboarding: boolean) =>
    (rowData: EhrConnectionRowData) => {
      if (!isOnboarding) {
        // Navigate to edit route when not in onboarding mode
        ehrConnectionStore.ui.navigate({
          to: ROUTES.EHR_CONNECTION_EDIT,
          params: { organizationId: rowData.id },
          replace: false
        })
      } else {
        // Direct modal opening for onboarding mode
        ehrConnectionStore.openEditModal(rowData)
      }
    }
)

/**
 * Handler for testing a connection
 */
export const handleTestConnection = action(
  (ehrConnectionStore: EhrConnectionStore, isOnboarding: boolean) =>
    (rowData: EhrConnectionRowData) => {
      if (!isOnboarding) {
        // Navigate to test route when not in onboarding mode
        ehrConnectionStore.ui.navigate({
          to: ROUTES.EHR_CONNECTION_TEST,
          params: { organizationId: rowData.id },
          replace: false
        })
      } else {
        // Direct modal opening for onboarding mode
        ehrConnectionStore.openTestModal(rowData)
      }
    }
)

/**
 * Handler for deleting an organization
 */
export const handleDelete = action(
  (ehrConnectionStore: EhrConnectionStore) =>
    (rowData: EhrConnectionRowData) => {
      ehrConnectionStore.openDeleteModal(rowData)
    }
)

/**
 * Handler for toggling EHR note uploads
 */
export const handleEhrNoteToggle = action(
  (ehrConnectionStore: EhrConnectionStore) =>
    (rowData: EhrConnectionRowData) => {
      ehrConnectionStore.openEhrNotesModal(rowData)
    }
)

/**
 * Handler for row clicks
 */
export const handleRowClick = action(
  (ehrConnectionStore: EhrConnectionStore, isOnboarding: boolean) =>
    (event: RowClickedEvent<EhrConnectionRowData>) => {
      if (event.data) {
        handleEdit(ehrConnectionStore, isOnboarding)(event.data)
      }
    }
)

/**
 * Handler for opening the create modal/drawer
 * - In onboarding mode: opens modal directly
 * - In non-onboarding mode: navigates to create route (drawer opens via route handler)
 */
export const handleOpenCreateModal = action(
  (ehrConnectionStore: EhrConnectionStore, isOnboarding: boolean) => () => {
    if (isOnboarding) {
      // Open modal directly in onboarding mode
      ehrConnectionStore.openCreateModal()
    } else {
      // Navigate to create route - drawer will open via handleRouteBasedModalManagement
      ehrConnectionStore.ui.navigate({
        to: ROUTES.EHR_CONNECTION_CREATE,
        replace: false
      })
    }
  }
)

/**
 * Handler for closing the organization modal
 */
export const handleCloseOrganizationModal = action(
  (ehrConnectionStore: EhrConnectionStore, isOnboarding: boolean) => () => {
    ehrConnectionStore.closeOrganizationModal()

    // Navigate back to main route when not in onboarding mode
    if (!isOnboarding) {
      ehrConnectionStore.ui.navigate({
        to: ROUTES.EHR_CONNECTION,
        replace: false
      })
    }
  }
)

/**
 * Handler for closing the delete modal
 */
export const handleCloseDeleteModal = action(
  (ehrConnectionStore: EhrConnectionStore) => () => {
    ehrConnectionStore.closeDeleteModal()
  }
)

/**
 * Handler for closing the EHR notes modal
 */
export const handleCloseEhrNotesModal = action(
  (ehrConnectionStore: EhrConnectionStore) => () => {
    ehrConnectionStore.closeEhrNotesModal()
  }
)

/**
 * Handler for submitting organization changes
 */
export const handleSubmit = action(
  (
    ehrConnectionStore: EhrConnectionStore,
    organizationFilterStore: OrganizationFilterStore
  ) =>
    async (data: OrganizationDomain.OrganizationUpdateResponse) => {
      // Update the organization data in the store (optimistic update)
      ehrConnectionStore.updateRowDataWithOrganization(data)

      // Refetch organization data for OrganizationFilterStore
      await organizationFilterStore.refetchOrganizations()
    }
)

/**
 * Handler for deleting an organization
 */
export const handleDeleteOrganization = (
  ehrConnectionStore: EhrConnectionStore,
  organizationFilterStore: OrganizationFilterStore,
  queryClient: QueryClient,
  deleteOrganizationMutation: UseMutationResult<
    OrganizationDomain.OrganizationDeleteResponse,
    Error,
    OrganizationDomain.OrganizationDeleteRequest,
    unknown
  >,
  toast: ToastFunction
) => {
  return (organizationId: string) => {
    ehrConnectionStore.setIsProcessing(true)
    ehrConnectionStore.setHasDeleteError(false)

    // Get the organization name for the toast message
    const organizationName = ehrConnectionStore.selectedOrganization?.name || ''

    // Use the mutation to delete the organization with proper request object
    deleteOrganizationMutation.mutate(
      { id: organizationId },
      {
        onSuccess: async response => {
          if (response.success) {
            // Remove the organization from the table
            ehrConnectionStore.removeOrganizationFromRowData(organizationId)

            // Update the organization list cache
            queryClient.setQueryData(
              ['getOrganizationList', {}],
              (
                oldData:
                  | OrganizationDomain.OrganizationsSummaryGetResponse
                  | undefined
              ) => {
                if (!oldData) return oldData
                return oldData.filter(org => org.id !== organizationId)
              }
            )

            // Refetch organization data for OrganizationFilterStore
            await organizationFilterStore.refetchOrganizations()

            // Close the modal and reset state
            ehrConnectionStore.setIsProcessing(false)
            handleCloseDeleteModal(ehrConnectionStore)()

            // Show success toast using store's t function
            toast({
              title: ehrConnectionStore.t(
                'routes.ehrConnection.deleteOrganization.success.title'
              ),
              description: (
                <TypedTrans
                  i18nKey="routes.ehrConnection.deleteOrganization.success.description"
                  values={{ name: organizationName }}
                />
              ),
              variant: 'success',
              testIdKey: 'ehr-organization-deleted'
            })

            // Log using store's logger
            ehrConnectionStore.logger.log(
              'Organization deleted successfully:',
              response.message
            )
          } else {
            ehrConnectionStore.setIsProcessing(false)
            ehrConnectionStore.setHasDeleteError(true)
            ehrConnectionStore.logger.error(
              'Organization deletion returned error:',
              response.error
            )
          }
        },
        onError: error => {
          ehrConnectionStore.setIsProcessing(false)
          ehrConnectionStore.setHasDeleteError(true)
          ehrConnectionStore.logger.error('Error deleting organization:', error)
        }
      }
    )
  }
}

/**
 * Handler for confirming EHR notes toggle
 */
export const handleEhrNotesConfirm = (
  ehrConnectionStore: EhrConnectionStore,
  organizationFilterStore: OrganizationFilterStore,
  ehrNoteToggleMutation: UseMutationResult<
    OrganizationDomain.OrganizationEhrNotesToggleResponse,
    Error,
    OrganizationDomain.OrganizationEhrNotesToggleRequest,
    unknown
  >,
  toast: ToastFunction
) => {
  return (action: 'enable' | 'disable') => {
    const selectedOrganization = ehrConnectionStore.selectedOrganization
    if (!selectedOrganization) return

    ehrConnectionStore.setIsProcessing(true)
    ehrNoteToggleMutation.mutate(
      {
        organizationId: selectedOrganization.id,
        enabled: action === 'enable'
      },
      {
        onSuccess: async response => {
          ehrConnectionStore.setIsProcessing(false)
          if (response.notesEnabled !== undefined) {
            ehrConnectionStore.updateSelectedOrganization({
              notes: action === 'enable'
            })

            // Refetch organization data for OrganizationFilterStore
            await organizationFilterStore.refetchOrganizations()

            // Use store's t function for translations
            const actionText =
              action === 'enable'
                ? ehrConnectionStore.t('common.status.enabled')
                : ehrConnectionStore.t('common.status.disabled')

            toast({
              title: ehrConnectionStore.t(
                'routes.ehrConnection.ehrNoteUpdates.success.title',
                { action: actionText }
              ),
              description: (
                <TypedTrans
                  i18nKey="routes.ehrConnection.ehrNoteUpdates.success.description"
                  values={{
                    action: actionText.toLowerCase(),
                    name: selectedOrganization.name
                  }}
                />
              ),
              variant: 'success',
              testIdKey: 'ehr-notes-updated-success'
            })
            handleCloseEhrNotesModal(ehrConnectionStore)()
            return
          }

          // Failure case - use store's t function
          const actionText =
            action === 'enable'
              ? ehrConnectionStore.t('common.status.enabled').toLowerCase()
              : ehrConnectionStore.t('common.status.disabled').toLowerCase()

          toast({
            title: ehrConnectionStore.t(
              'routes.ehrConnection.ehrNoteUpdates.failure.title'
            ),
            description: (
              <TypedTrans
                i18nKey="routes.ehrConnection.ehrNoteUpdates.failure.description"
                values={{
                  action: actionText,
                  name: selectedOrganization.name
                }}
              />
            ),
            variant: 'destructive',
            testIdKey: 'ehr-notes-updated-failure'
          })
          handleCloseEhrNotesModal(ehrConnectionStore)()
        },
        onError: _error => {
          ehrConnectionStore.setIsProcessing(false)

          // Use store's t function for translations
          const actionText =
            action === 'enable'
              ? ehrConnectionStore.t('common.status.enabled').toLowerCase()
              : ehrConnectionStore.t('common.status.disabled').toLowerCase()

          toast({
            title: ehrConnectionStore.t(
              'routes.ehrConnection.ehrNoteUpdates.failure.title'
            ),
            description: (
              <TypedTrans
                i18nKey="routes.ehrConnection.ehrNoteUpdates.failure.description"
                values={{
                  action: actionText,
                  name: selectedOrganization.name
                }}
              />
            ),
            variant: 'destructive',
            testIdKey: 'ehr-notes-updated-error'
          })
          handleCloseEhrNotesModal(ehrConnectionStore)()
        }
      }
    )
  }
}

/**
 * Handler for validating the onboarding step
 */
export const handleValidateStep = (
  ehrConnectionStore: EhrConnectionStore,
  organizationFilterStore: OrganizationFilterStore,
  isOnboarding: boolean
) => {
  return async (): Promise<OnboardingStepValidationResult> => {
    if (isOnboarding) {
      return ehrConnectionStore.validateOnboardingStep(
        organizationFilterStore.allOrganizations || undefined
      )
    }
    return { isValid: true }
  }
}

/**
 * Handler for saving the onboarding step
 */
export const handleSaveStep = (ehrConnectionStore: EhrConnectionStore) => {
  return async (): Promise<boolean> => {
    return ehrConnectionStore.saveOnboardingStep()
  }
}

/**
 * Handler for checking if there are unsaved changes in the onboarding step
 */
export const handleHasUnsavedChanges = (
  ehrConnectionStore: EhrConnectionStore
) => {
  return (): boolean => {
    return ehrConnectionStore.hasUnsavedOnboardingChanges()
  }
}
