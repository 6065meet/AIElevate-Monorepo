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
  EhrConnectionRowDataLegacy,
  EhrConnectionStoreLegacy
} from '@/src/stores/EhrConnectionStoreLegacy'
import type { OrganizationFilterStore } from '@/src/stores/OrganizationFilterStore'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'

type ToastFunction = (options: {
  title: string
  description: string | React.ReactElement
  variant?: 'default' | 'success' | 'destructive'
  testIdKey?: string
}) => void

/**
 * Handles route-based modal management
 */
export const handleRouteBasedModalManagement = action(
  (
    ehrConnectionStoreLegacy: EhrConnectionStoreLegacy,
    matches: Array<MakeRouteMatchUnion<RegisteredRouter>>,
    isOnboarding: boolean
  ) => {
    if (isOnboarding) return

    const createMatch = matches.find(
      match => match.routeId === ROUTES.EHR_CONNECTION_CREATE
    )

    if (createMatch) {
      ehrConnectionStoreLegacy.openCreateModal()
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
        const organization = ehrConnectionStoreLegacy.rowData?.find(
          org => org.id === organizationId
        )

        if (organization) {
          ehrConnectionStoreLegacy.openTestModal(organization)
        }
      }
      return
    }

    const editMatch = matches.find(
      match => match.routeId === ROUTES.EHR_CONNECTION_EDIT
    )

    if (editMatch) {
      const organizationId = (
        editMatch.params as Record<string, string | undefined>
      )?.organizationId

      if (organizationId) {
        const organization = ehrConnectionStoreLegacy.rowData?.find(
          org => org.id === organizationId
        )

        if (organization) {
          ehrConnectionStoreLegacy.openEditModal(organization)
        }
      }
      return
    }

    const isOnMainRoute = matches.some(
      match => match.routeId === ROUTES.EHR_CONNECTION
    )

    if (isOnMainRoute && ehrConnectionStoreLegacy.isOrganizationModalOpen) {
      ehrConnectionStoreLegacy.closeOrganizationModal()
    }
  }
)

/**
 * Handler for editing an organization
 */
export const handleEdit = action(
  (ehrConnectionStoreLegacy: EhrConnectionStoreLegacy, isOnboarding: boolean) =>
    (rowData: EhrConnectionRowDataLegacy) => {
      if (!isOnboarding) {
        // Navigate to edit route when not in onboarding mode
        ehrConnectionStoreLegacy.ui.navigate({
          to: ROUTES.EHR_CONNECTION_EDIT,
          params: { organizationId: rowData.id },
          replace: false
        })
      } else {
        // Direct modal opening for onboarding mode
        ehrConnectionStoreLegacy.openEditModal(rowData)
      }
    }
)

/**
 * Handler for testing a connection
 */
export const handleTestConnection = action(
  (ehrConnectionStoreLegacy: EhrConnectionStoreLegacy, isOnboarding: boolean) =>
    (rowData: EhrConnectionRowDataLegacy) => {
      if (!isOnboarding) {
        // Navigate to test route when not in onboarding mode
        ehrConnectionStoreLegacy.ui.navigate({
          to: ROUTES.EHR_CONNECTION_TEST,
          params: { organizationId: rowData.id },
          replace: false
        })
      } else {
        // Direct modal opening for onboarding mode
        ehrConnectionStoreLegacy.openTestModal(rowData)
      }
    }
)

/**
 * Handler for deleting an organization
 */
export const handleDelete = action(
  (ehrConnectionStoreLegacy: EhrConnectionStoreLegacy) =>
    (rowData: EhrConnectionRowDataLegacy) => {
      ehrConnectionStoreLegacy.openDeleteModal(rowData)
    }
)

/**
 * Handler for toggling EHR note uploads
 */
export const handleEhrNoteToggle = action(
  (ehrConnectionStoreLegacy: EhrConnectionStoreLegacy) =>
    (rowData: EhrConnectionRowDataLegacy) => {
      ehrConnectionStoreLegacy.openEhrNotesModal(rowData)
    }
)

/**
 * Handler for row clicks
 */
export const handleRowClick = action(
  (ehrConnectionStoreLegacy: EhrConnectionStoreLegacy, isOnboarding: boolean) =>
    (event: RowClickedEvent<EhrConnectionRowDataLegacy>) => {
      if (event.data) {
        handleEdit(ehrConnectionStoreLegacy, isOnboarding)(event.data)
      }
    }
)

/**
 * Handler for opening the create modal
 */
export const handleOpenCreateModal = action(
  (ehrConnectionStoreLegacy: EhrConnectionStoreLegacy, isOnboarding: boolean) =>
    () => {
      ehrConnectionStoreLegacy.openCreateModal()

      // Update URL when not in onboarding mode
      if (!isOnboarding) {
        ehrConnectionStoreLegacy.ui.navigate({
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
  (ehrConnectionStoreLegacy: EhrConnectionStoreLegacy, isOnboarding: boolean) =>
    () => {
      ehrConnectionStoreLegacy.closeOrganizationModal()

      // Navigate back to main route when not in onboarding mode
      if (!isOnboarding) {
        ehrConnectionStoreLegacy.ui.navigate({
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
  (ehrConnectionStoreLegacy: EhrConnectionStoreLegacy) => () => {
    ehrConnectionStoreLegacy.closeDeleteModal()
  }
)

/**
 * Handler for closing the EHR notes modal
 */
export const handleCloseEhrNotesModal = action(
  (ehrConnectionStoreLegacy: EhrConnectionStoreLegacy) => () => {
    ehrConnectionStoreLegacy.closeEhrNotesModal()
  }
)

/**
 * Handler for submitting organization changes
 */
export const handleSubmit = action(
  (
    ehrConnectionStoreLegacy: EhrConnectionStoreLegacy,
    organizationFilterStore: OrganizationFilterStore
  ) =>
    async (data: OrganizationDomain.OrganizationUpdateResponse) => {
      // Update the organization data in the store
      ehrConnectionStoreLegacy.updateRowDataWithOrganization(data)

      // Refetch organization data for OrganizationFilterStore
      await organizationFilterStore.refetchOrganizations()
    }
)

/**
 * Handler for deleting an organization
 */
export const handleDeleteOrganization = (
  ehrConnectionStoreLegacy: EhrConnectionStoreLegacy,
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
    ehrConnectionStoreLegacy.setIsProcessing(true)
    ehrConnectionStoreLegacy.setHasDeleteError(false)

    // Get the organization name for the toast message
    const organizationName =
      ehrConnectionStoreLegacy.selectedOrganization?.name || ''

    // Use the mutation to delete the organization with proper request object
    deleteOrganizationMutation.mutate(
      { id: organizationId },
      {
        onSuccess: async response => {
          if (response.success) {
            // Remove the organization from the table
            ehrConnectionStoreLegacy.removeOrganizationFromRowData(
              organizationId
            )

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
            ehrConnectionStoreLegacy.setIsProcessing(false)
            handleCloseDeleteModal(ehrConnectionStoreLegacy)()

            // Show success toast using store's t function
            toast({
              title: ehrConnectionStoreLegacy.t(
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
            ehrConnectionStoreLegacy.logger.log(
              'Organization deleted successfully:',
              response.message
            )
          } else {
            ehrConnectionStoreLegacy.setIsProcessing(false)
            ehrConnectionStoreLegacy.setHasDeleteError(true)
            ehrConnectionStoreLegacy.logger.error(
              'Organization deletion returned error:',
              response.error
            )
          }
        },
        onError: error => {
          ehrConnectionStoreLegacy.setIsProcessing(false)
          ehrConnectionStoreLegacy.setHasDeleteError(true)
          ehrConnectionStoreLegacy.logger.error(
            'Error deleting organization:',
            error
          )
        }
      }
    )
  }
}

/**
 * Handler for confirming EHR notes toggle
 */
export const handleEhrNotesConfirm = (
  ehrConnectionStoreLegacy: EhrConnectionStoreLegacy,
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
    const selectedOrganization = ehrConnectionStoreLegacy.selectedOrganization
    if (!selectedOrganization) return

    ehrConnectionStoreLegacy.setIsProcessing(true)
    ehrNoteToggleMutation.mutate(
      {
        organizationId: selectedOrganization.id,
        enabled: action === 'enable'
      },
      {
        onSuccess: async response => {
          ehrConnectionStoreLegacy.setIsProcessing(false)
          if (response.notesEnabled !== undefined) {
            ehrConnectionStoreLegacy.updateSelectedOrganization({
              notes: action === 'enable'
            })

            // Refetch organization data for OrganizationFilterStore
            await organizationFilterStore.refetchOrganizations()

            // Use store's t function for translations
            const actionText =
              action === 'enable'
                ? ehrConnectionStoreLegacy.t('common.status.enabled')
                : ehrConnectionStoreLegacy.t('common.status.disabled')

            toast({
              title: ehrConnectionStoreLegacy.t(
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
            handleCloseEhrNotesModal(ehrConnectionStoreLegacy)()
            return
          }

          // Failure case - use store's t function
          const actionText =
            action === 'enable'
              ? ehrConnectionStoreLegacy
                  .t('common.status.enabled')
                  .toLowerCase()
              : ehrConnectionStoreLegacy
                  .t('common.status.disabled')
                  .toLowerCase()

          toast({
            title: ehrConnectionStoreLegacy.t(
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
          handleCloseEhrNotesModal(ehrConnectionStoreLegacy)()
        },
        onError: _error => {
          ehrConnectionStoreLegacy.setIsProcessing(false)

          // Use store's t function for translations
          const actionText =
            action === 'enable'
              ? ehrConnectionStoreLegacy
                  .t('common.status.enabled')
                  .toLowerCase()
              : ehrConnectionStoreLegacy
                  .t('common.status.disabled')
                  .toLowerCase()

          toast({
            title: ehrConnectionStoreLegacy.t(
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
          handleCloseEhrNotesModal(ehrConnectionStoreLegacy)()
        }
      }
    )
  }
}

/**
 * Handler for validating the onboarding step
 */
export const handleValidateStep = (
  ehrConnectionStoreLegacy: EhrConnectionStoreLegacy,
  organizationFilterStore: OrganizationFilterStore,
  isOnboarding: boolean
) => {
  return async (): Promise<OnboardingStepValidationResult> => {
    if (isOnboarding) {
      return ehrConnectionStoreLegacy.validateOnboardingStep(
        organizationFilterStore.allOrganizations || undefined
      )
    }
    return { isValid: true }
  }
}

/**
 * Handler for saving the onboarding step
 */
export const handleSaveStep = (
  ehrConnectionStoreLegacy: EhrConnectionStoreLegacy
) => {
  return async (): Promise<boolean> => {
    return ehrConnectionStoreLegacy.saveOnboardingStep()
  }
}

/**
 * Handler for checking if there are unsaved changes in the onboarding step
 */
export const handleHasUnsavedChanges = (
  ehrConnectionStoreLegacy: EhrConnectionStoreLegacy
) => {
  return (): boolean => {
    return ehrConnectionStoreLegacy.hasUnsavedOnboardingChanges()
  }
}
