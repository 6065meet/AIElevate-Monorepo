import { useQueryClient } from '@tanstack/react-query'
import { useMatches, useNavigate } from '@tanstack/react-router'
import type {
  ColDef,
  ICellRendererParams,
  RowClickedEvent
} from 'ag-grid-community'
import type { AgGridReact } from 'ag-grid-react'
import {
  ClipboardCheck,
  ClipboardX,
  FileDown,
  MoreVertical,
  Pencil,
  PlusIcon,
  PowerOffIcon,
  ServerIcon,
  Trash2Icon
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import {
  BasicMenu,
  BasicTag,
  BasicTagGroup,
  Button,
  LoadingAnimation,
  MenuItem,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import FancyDataTable from '@/src/components/ui/FancyDataTable'
import PageContent from '@/src/components/ui/PageContent'
import PageHeader from '@/src/components/ui/PageHeader'
import { Ability } from '@/src/helpers/PermissionsHelper'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useDeleteOrganizationMutation } from '@/src/queries/useDeleteOrganizationMutation'
import { useGetEhrVendorDataQuery } from '@/src/queries/useGetEhrVendorDataQuery'
import { useGetOrganizationListQuery } from '@/src/queries/useGetOrganizationListQuery'
import { usePostOrganizationEhrNoteToggleMutation } from '@/src/queries/usePostOrganizationEhrNoteToggleMutation'
import type { EhrConnectionRowData } from '@/src/stores/EhrConnectionStore'
import type {
  OnboardingStepProps,
  OnboardingStepValidationResult
} from '@/src/types/OnboardingStepRef'
import OnboardingStepPager from '../OnboardingRoute/OnboardingStepPager'
import DeleteOrganizationModal from './DeleteOrganizationModal'
import EditOrganizationModal from './EditOrganizationModal'
import EhrConnectionColumnVisibilityAndOrderMenu from './EhrConnectionColumnVisibilityAndOrderMenu'
import { EhrConnectionNoRowsOverlay } from './EhrConnectionNoRowsOverlay'
import EhrNotesModal from './ToggleEhrNotesPrompt'

export default observer(function EhrConnectionRoute(
  props: OnboardingStepProps
) {
  const { t } = useTypedI18n()
  const { isOnboarding = false, currentStep } = props
  const { error: logError, log } = useDebugLog()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const { ehrConnectionStore, organizationFilterStore, userStore } = useStores()
  const navigate = useNavigate()
  const matches = useMatches()
  // Modal and processing state is now managed in the store
  const isOrganizationModalOpen = ehrConnectionStore.isOrganizationModalOpen
  const isDeleteModalOpen = ehrConnectionStore.isDeleteModalOpen
  const isEhrNotesModalOpen = ehrConnectionStore.isEhrNotesModalOpen
  const selectedOrganization = ehrConnectionStore.selectedOrganization
  const isProcessing = ehrConnectionStore.isProcessing
  const hasDeleteError = ehrConnectionStore.hasDeleteError
  const rowData = ehrConnectionStore.rowData

  // Create a ref for the AG Grid
  const gridRef = useRef<AgGridReact<EhrConnectionRowData>>(null)

  // Initialize the delete organization mutation
  const deleteOrganizationMutation = useDeleteOrganizationMutation()

  // Handle route-based modal opening (when not in onboarding mode)
  useEffect(() => {
    ehrConnectionStore.handleRouteBasedModalManagement(matches, isOnboarding)
  }, [matches, isOnboarding, ehrConnectionStore])

  // Cell renderer for the actions column
  const ActionsMenu = (params: ICellRendererParams<EhrConnectionRowData>) => {
    const rowData = params.data
    if (!rowData) return null

    const handleEdit = () => {
      if (!isOnboarding) {
        // Navigate to edit route when not in onboarding mode
        navigate({
          to: '/ehr-connection/organization/$organizationId/edit',
          params: { organizationId: rowData.id },
          replace: false
        })
      } else {
        // Direct modal opening for onboarding mode
        ehrConnectionStore.openEditModal(rowData)
      }
    }

    const handleDisable = () => {
      log('Disable clicked for:', rowData.name)
      // Implement disable functionality
    }

    const handleTestConnection = () => {
      if (!isOnboarding) {
        // Navigate to test route when not in onboarding mode
        navigate({
          to: '/ehr-connection/organization/$organizationId/test',
          params: { organizationId: rowData.id },
          replace: false
        })
      } else {
        // Direct modal opening for onboarding mode
        ehrConnectionStore.openTestModal(rowData)
      }
    }

    const handleDelete = () => {
      ehrConnectionStore.openDeleteModal(rowData)
    }

    const handleEhrNoteToggle = () => {
      ehrConnectionStore.openEhrNotesModal(rowData)
    }

    const iconSize = 16
    const iconClass = 'mr-1'
    const menuItemClass = 'mb-2'

    return (
      <div className="w-full h-full flex items-center justify-end">
        <BasicMenu
          icon={<MoreVertical size={iconSize} />}
          variant="ghost"
          className="m-2"
        >
          {/* Edit */}
          <MenuItem onAction={handleEdit} className={menuItemClass}>
            <Pencil size={iconSize} className={iconClass} />
            {t('common.labels.edit')}
          </MenuItem>

          {/* EHR Note Uploads */}
          {userStore.currentUserCan(Ability.ENABLE_EHR_NOTE_UPLOAD) && (
            <TooltipTrigger>
              <MenuItem
                onAction={handleEhrNoteToggle}
                className={menuItemClass}
              >
                {rowData.notes ? (
                  <ClipboardX size={iconSize} className={iconClass} />
                ) : (
                  <ClipboardCheck size={iconSize} className={iconClass} />
                )}
                {t('routes.ehrConnection.ehrNoteUpdates.label', {
                  action: rowData.notes
                    ? t('common.labels.disable')
                    : t('common.labels.enable')
                })}
              </MenuItem>
              {/* FIXME Tooltips do not trigger when wrapping MenuItem */}
              <Tooltip>
                <div className="max-w-[400px]">
                  {t('routes.ehrConnection.ehrNoteUpdates.tooltip')}
                </div>
              </Tooltip>
            </TooltipTrigger>
          )}

          {/* Test Connection */}
          <MenuItem onAction={handleTestConnection} className={menuItemClass}>
            <ServerIcon size={iconSize} className={iconClass} />
            {t('common.labels.testConnection')}
          </MenuItem>

          {/* Not rendering menu item due to lack of support and to avoid capturing tab focus */}
          {false && (
            <MenuItem onAction={handleDisable} className={menuItemClass}>
              <PowerOffIcon size={iconSize} className={iconClass} />
              {t('common.labels.disable')}
            </MenuItem>
          )}

          {/* Delete */}
          <MenuItem onAction={handleDelete}>
            <Trash2Icon size={iconSize} className={iconClass} />
            {t('common.labels.delete')}
          </MenuItem>
        </BasicMenu>
      </div>
    )
  }

  // Fetch EHR vendor data using the query hook
  const {
    data: ehrVendorData,
    isLoading: isEhrVendorLoading,
    error: ehrVendorError,
    isError: isEhrVendorError
  } = useGetEhrVendorDataQuery({})

  useEffect(() => {
    if (isEhrVendorError) {
      logError('Error fetching EHR vendor data:', ehrVendorError)
    }
  }, [ehrVendorData, isEhrVendorError, ehrVendorError])

  // Fetch organization data using the query hook
  const {
    data: organizationData,
    isLoading,
    error,
    isError
  } = useGetOrganizationListQuery({})

  // Handle data updates
  useEffect(() => {
    if (isError) {
      logError('Error fetching organization data:', error)
    }

    if (ehrVendorData) {
      ehrConnectionStore.setEhrVendorData(ehrVendorData)
    }

    if (organizationData?.length && ehrVendorData) {
      const mappedData =
        ehrConnectionStore.mapOrganizationDataToRows(organizationData)
      ehrConnectionStore.setRowData(mappedData)

      // Force the grid to update pagination when data changes
      if (gridRef.current?.api) {
        // Wait a tick for the rowData to be applied
        setTimeout(() => {
          // Reset to first page when data changes
          ehrConnectionStore.resetCurrentPageOnDataChange()
          gridRef.current?.api?.paginationGoToPage(0)
        }, 0)
      }
    }
  }, [organizationData, isError, error, ehrVendorData, ehrConnectionStore])

  // Onboarding step validation function
  const validateStep = async (): Promise<OnboardingStepValidationResult> => {
    if (isOnboarding) {
      return ehrConnectionStore.validateOnboardingStep(
        organizationData || undefined
      )
    }
    return { isValid: true }
  }

  // Onboarding step save function
  const saveStep = async (): Promise<boolean> => {
    return ehrConnectionStore.saveOnboardingStep()
  }

  // Onboarding step unsaved changes check function
  const hasUnsavedChangesStep = (): boolean => {
    return ehrConnectionStore.hasUnsavedOnboardingChanges()
  }

  // Initialize the store's column definitions
  useEffect(() => {
    const initialColDefs: ColDef<EhrConnectionRowData>[] = [
      {
        field: 'name',
        headerName: t('routes.ehrConnection.columns.name'),
        minWidth: 100, // Small minimum to prevent over-shrinking
        flex: 10,
        sort: 'asc', // Add default ascending sort to the name column
        comparator: (valueA: string, valueB: string) => {
          // Case insensitive comparison
          return valueA.toLowerCase().localeCompare(valueB.toLowerCase())
        },
        cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => {
          const name = params.value as string
          const status = params.data?.status as string

          const isDisabled = ehrConnectionStore.isStatusDisabled(status || '')
          const textColorClass = isDisabled
            ? 'text-[#676767] dark:text-[#A0A0A0]'
            : ''

          return <div className={`${textColorClass}`}>{name}</div>
        }
      },
      {
        field: 'system',
        headerName: t('routes.ehrConnection.columns.system'),
        width: 150,
        cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => {
          const system = params.value as string
          const status = params.data?.status as string

          const isDisabled = ehrConnectionStore.isStatusDisabled(status || '')
          const className = `text-bold bg-[#F5F5F5] dark:bg-[#2A2A2A] ${isDisabled ? 'text-[#676767] dark:text-[#A0A0A0]' : 'text-[#000000] dark:text-[#fff]'}`

          const tagItem = {
            id: system,
            name: system
          }
          return (
            <div className="flex items-center h-full">
              <BasicTagGroup
                items={[tagItem]}
                className="gap-0"
                aria-label={tagItem.name}
              >
                {item => (
                  <BasicTag key={item.id} className={className}>
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>
            </div>
          )
        }
      },
      {
        field: 'updated_at',
        headerName: t('routes.ehrConnection.columns.lastUpdated'),
        width: 200,
        cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => {
          const lastProcessedAt = params.value as string
          const status = params.data?.status as string

          // Check if status is disabled to apply dimmed styling
          const isDisabled =
            status &&
            status.toLowerCase() !== 'healthy' &&
            status.toLowerCase() !== 'error'

          const textColorClass = isDisabled
            ? 'text-[#676767] dark:text-[#A0A0A0]'
            : ''
          return (
            <div className={`flex items-center ${textColorClass}`}>
              {lastProcessedAt ? (
                <>
                  <FileDown size={20} className={`mr-2 ${textColorClass}`} />
                  <span>
                    {ehrConnectionStore.formatDateForDisplay(lastProcessedAt)}
                  </span>
                </>
              ) : (
                '-'
              )}
            </div>
          )
        }
      },
      {
        field: 'frequency',
        headerName: t('routes.ehrConnection.columns.frequency'),
        width: 150,
        cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => {
          const frequency = params.value as string
          const status = params.data?.status as string

          const isDisabled = ehrConnectionStore.isStatusDisabled(status || '')
          const textColorClass = isDisabled
            ? 'text-[#676767] dark:text-[#A0A0A0]'
            : ''

          const displayFrequency =
            ehrConnectionStore.getFormattedFrequency(frequency)

          return <div className={`${textColorClass}`}>{displayFrequency}</div>
        }
      },
      {
        field: 'status',
        headerName: t('routes.ehrConnection.columns.status'),
        width: 150,
        cellRenderer: (params: ICellRendererParams<EhrConnectionRowData>) => {
          const status = params.value as string

          const className = ehrConnectionStore.getStatusClasses(status)
          const tagItem = {
            id: status,
            name: ehrConnectionStore.getStatusLabel(status)
          }
          return (
            <div className="flex items-center h-full">
              <BasicTagGroup
                items={[tagItem]}
                className="gap-0"
                aria-label={tagItem.name}
              >
                {item => (
                  <BasicTag key={item.id} className={className}>
                    {item.name}
                  </BasicTag>
                )}
              </BasicTagGroup>
            </div>
          )
        }
      },
      {
        colId: 'actions',
        minWidth: 60,
        flex: 1,
        headerName: '',
        headerComponent: () => (
          <EhrConnectionColumnVisibilityAndOrderMenu gridRef={gridRef} />
        ),
        cellRenderer: ActionsMenu,
        sortable: false,
        filter: false,
        resizable: false
      }
    ]

    // Set the column definitions in the store
    ehrConnectionStore.setColDefs(initialColDefs)
  }, [t, ehrConnectionStore])

  // Use colDefs from the store
  const colDefs = ehrConnectionStore.colDefs

  // Handler for row clicks to open edit modal
  const onRowClicked = (event: RowClickedEvent<EhrConnectionRowData>) => {
    const rowData = event.data
    if (rowData) {
      if (!isOnboarding) {
        // Navigate to edit route when not in onboarding mode
        navigate({
          to: '/ehr-connection/organization/$organizationId/edit',
          params: { organizationId: rowData.id },
          replace: false
        })
      } else {
        // Direct modal opening for onboarding mode
        ehrConnectionStore.openEditModal(rowData)
      }
    }
  }

  const openCreateModal = () => {
    ehrConnectionStore.openCreateModal()

    // Update URL when not in onboarding mode
    if (!isOnboarding) {
      navigate({
        to: '/ehr-connection/organization/create',
        replace: false
      })
    }
  }

  const closeOrganizationModal = () => {
    ehrConnectionStore.closeOrganizationModal()

    // Navigate back to main route when not in onboarding mode
    if (!isOnboarding) {
      navigate({
        to: '/ehr-connection',
        replace: false
      })
    }
  }

  const handleSubmit = (
    data: OrganizationDomain.OrganizationUpdateResponse
  ) => {
    // Update the organization data in the store
    ehrConnectionStore.updateRowDataWithOrganization(data)

    // Refetch organization data for OrganizationFilterStore
    organizationFilterStore.refetchOrganizations()

    // Invalidate organization queries for React Query components (after our refetch)
    setTimeout(() => {
      queryClient.invalidateQueries({
        queryKey: ['getOrganizationList']
      })
    }, 50)

    // Force the grid to update and go to the first page to show the new/updated organization
    if (gridRef.current?.api) {
      ehrConnectionStore.resetCurrentPageOnDataChange()
      gridRef.current.api.paginationGoToPage(0)
    }
  }

  const closeDeleteModal = () => {
    ehrConnectionStore.closeDeleteModal()
  }

  const handleDeleteOrganization = (organizationId: string) => {
    ehrConnectionStore.setIsProcessing(true)
    ehrConnectionStore.setHasDeleteError(false)

    // Get the organization name for the toast message
    const organizationName = selectedOrganization?.name || ''

    // Use the mutation to delete the organization with proper request object
    deleteOrganizationMutation.mutate(
      { id: organizationId },
      {
        onSuccess: response => {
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
            organizationFilterStore.refetchOrganizations()

            // Invalidate organization queries for React Query components (after our refetch)
            setTimeout(() => {
              queryClient.invalidateQueries({
                queryKey: ['getOrganizationList']
              })
            }, 50)

            // Close the modal and reset state
            ehrConnectionStore.setIsProcessing(false)
            closeDeleteModal()

            // Show success toast
            toast({
              title: t('routes.ehrConnection.deleteOrganization.success.title'),
              description: (
                <TypedTrans
                  i18nKey="routes.ehrConnection.deleteOrganization.success.description"
                  values={{ name: organizationName }}
                />
              ),
              variant: 'success'
            })

            log('Organization deleted successfully:', response.message)
          } else {
            ehrConnectionStore.setIsProcessing(false)
            ehrConnectionStore.setHasDeleteError(true)
            logError('Organization deletion returned error:', response.error)
          }
        },
        onError: error => {
          ehrConnectionStore.setIsProcessing(false)
          ehrConnectionStore.setHasDeleteError(true)
          logError('Error deleting organization:', error)
        }
      }
    )
  }

  const closeEhrNotesModal = () => {
    ehrConnectionStore.closeEhrNotesModal()
  }

  const ehrNoteToggleMutation = usePostOrganizationEhrNoteToggleMutation()

  const handleEhrNotesConfirm = (action: 'enable' | 'disable') => {
    if (!selectedOrganization) return
    ehrConnectionStore.setIsProcessing(true)
    ehrNoteToggleMutation.mutate(
      {
        organizationId: selectedOrganization.id,
        enabled: action === 'enable'
      },
      {
        onSuccess: response => {
          ehrConnectionStore.setIsProcessing(false)
          if (response.notesEnabled !== undefined) {
            ehrConnectionStore.setSelectedOrganization({
              ...selectedOrganization,
              notes: action === 'enable'
            })

            // Refetch organization data for OrganizationFilterStore
            organizationFilterStore.refetchOrganizations()

            // Invalidate organization queries for React Query components (after our refetch)
            setTimeout(() => {
              queryClient.invalidateQueries({
                queryKey: ['getOrganizationList']
              })
            }, 50)

            toast({
              title: t('routes.ehrConnection.ehrNoteUpdates.success.title', {
                action:
                  action === 'enable'
                    ? t('common.status.enabled')
                    : t('common.status.disabled')
              }),
              description: (
                <TypedTrans
                  i18nKey="routes.ehrConnection.ehrNoteUpdates.success.description"
                  values={{
                    action:
                      action === 'enable'
                        ? t('common.status.enabled').toLowerCase()
                        : t('common.status.disabled').toLowerCase(),
                    name: selectedOrganization.name
                  }}
                />
              ),
              variant: 'success'
            })
            closeEhrNotesModal()
          } else {
            toast({
              title: t('routes.ehrConnection.ehrNoteUpdates.failure.title'),
              description: (
                <TypedTrans
                  i18nKey="routes.ehrConnection.ehrNoteUpdates.failure.description"
                  values={{
                    action:
                      action === 'enable'
                        ? t('common.status.enabled').toLowerCase()
                        : t('common.status.disabled').toLowerCase(),
                    name: selectedOrganization.name
                  }}
                />
              ),
              variant: 'destructive'
            })
            ehrConnectionStore.closeEhrNotesModal()
          }
        },
        onError: _error => {
          ehrConnectionStore.setIsProcessing(false)
          toast({
            title: t('routes.ehrConnection.ehrNoteUpdates.failure.title'),
            description: (
              <TypedTrans
                i18nKey="routes.ehrConnection.ehrNoteUpdates.failure.description"
                values={{
                  action:
                    action === 'enable'
                      ? t('common.status.enabled').toLowerCase()
                      : t('common.status.disabled').toLowerCase(),
                  name: selectedOrganization.name
                }}
              />
            ),
            variant: 'destructive'
          })
          ehrConnectionStore.closeEhrNotesModal()
        }
      }
    )
  }

  // Handler for grid ready event to ensure pagination is set up
  const onGridReady = () => {
    if (gridRef.current?.api) {
      // Restore pagination state from store (convert 1-based to 0-based)
      const zeroBasedPage = Math.max(0, ehrConnectionStore.currentPage - 1)
      gridRef.current.api.paginationGoToPage(zeroBasedPage)
    }
  }

  // Throw query errors to be caught by error boundaries
  if (error || ehrVendorError) {
    throw error || ehrVendorError
  }

  return (
    <>
      <PageContent className="gap-4 h-full">
        {isOnboarding && (
          <title>
            {t('routes.onboarding.documentTitleFormat', {
              stepTitle: t('routes.ehrConnection.title')
            })}
          </title>
        )}
        <div className="flex justify-between">
          {/* Header */}
          <PageHeader
            title={t('routes.ehrConnection.documentTitle')}
            instructions={t('routes.ehrConnection.description')}
          />

          {/* Not yet implemented */}
          <div className="hidden">
            {/* Universal Menu */}
            <BasicMenu
              data-testid="accounts-universal-menu"
              variant="ghost"
              size="icon"
            >
              <MenuItem>{t('common.placeholderText')}</MenuItem>
            </BasicMenu>
          </div>
        </div>

        {/* Content */}
        {isEhrVendorLoading ? (
          <LoadingAnimation block="parent" />
        ) : (
          <div className="rounded-lg flex flex-col flex-1 screen:overflow-auto mb-8 screen:p-4 bg-white dark:bg-[#3A3A3A] dark:text-[#F5F5F5]">
            {/* Filters */}
            <div className="flex flex-wrap gap-2 justify-between items-center mb-4">
              <div />
              <div>
                <Button
                  variant="outline"
                  subVariant="primary"
                  iconBefore={<PlusIcon size={16} />}
                  onClick={openCreateModal}
                >
                  {t('routes.ehrConnection.createOrganization.button')}
                </Button>
              </div>
            </div>

            {/* Table or Empty State */}
            <div className="flex-1 screen:overflow-auto">
              <FancyDataTable<EhrConnectionRowData>
                ref={gridRef}
                columnDefs={colDefs}
                rowData={rowData}
                pagerLabels={{ items: 'common.labels.organizations' }}
                onGridReady={onGridReady}
                suppressRowSelection
                noRowsOverlayComponent={
                  isLoading ? undefined : EhrConnectionNoRowsOverlay
                }
                loading={isLoading}
                onRowClicked={onRowClicked}
                paginationPageSize={ehrConnectionStore.pageSize}
                onPaginationChanged={() => {
                  if (gridRef.current?.api) {
                    const currentPage =
                      gridRef.current.api.paginationGetCurrentPage()
                    // Convert 0-based to 1-based for store
                    ehrConnectionStore.updateCurrentPage(currentPage + 1)
                  }
                }}
              />
            </div>
          </div>
        )}
      </PageContent>

      {/* Edit Organization Modal */}
      {isOrganizationModalOpen && (
        <EditOrganizationModal
          isOpen={isOrganizationModalOpen}
          isEdit={ehrConnectionStore.isEdit}
          isTest={ehrConnectionStore.isTest}
          selectedOrganization={selectedOrganization}
          ehrVendors={ehrVendorData || []}
          onClose={closeOrganizationModal}
          onSubmit={handleSubmit}
        />
      )}

      {/* Delete Organization Modal */}
      {selectedOrganization && (
        <DeleteOrganizationModal
          isOpen={isDeleteModalOpen}
          onClose={closeDeleteModal}
          onConfirm={handleDeleteOrganization}
          organizationId={selectedOrganization.id}
          organizationName={selectedOrganization.name}
          isLoading={isProcessing}
          hasError={hasDeleteError}
        />
      )}

      {/* EHR Notes Modal */}
      {selectedOrganization && (
        <EhrNotesModal
          isOpen={isEhrNotesModalOpen}
          onClose={closeEhrNotesModal}
          onConfirm={handleEhrNotesConfirm}
          currentlyEnabled={Boolean(selectedOrganization.notes)}
          organizationName={selectedOrganization.name}
        />
      )}

      {/* Onboarding Step Pager */}
      {isOnboarding && currentStep && (
        <OnboardingStepPager
          currentStep={currentStep}
          validateStep={validateStep}
          saveStep={saveStep}
          hasUnsavedChanges={hasUnsavedChangesStep}
        />
      )}
    </>
  )
})
