import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { useMatches, useNavigate } from '@tanstack/react-router'
import type {
  ColDef,
  ColumnVisibleEvent,
  GridReadyEvent,
  ICellRendererParams,
  RowSelectedEvent
} from 'ag-grid-community'
import type { AgGridReact } from 'ag-grid-react'
import {
  ChevronDownIcon,
  DownloadIcon,
  FilterXIcon,
  MoreVertical,
  PlusIcon
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Menu } from 'react-aria-components'
import { TestSelectors } from '@/library-common-resources/testing'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import {
  BasicCheckbox,
  BasicDateRangePicker,
  BasicMenu,
  BasicPicker,
  BasicTag,
  BasicTagGroup,
  Button,
  Link,
  MenuItem,
  MenuPopover,
  MenuSubTrigger,
  Popover,
  PopoverDialog,
  PopoverTrigger,
  type StandardRangeId,
  Status,
  useDialogContext
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import FancyDataTable from '@/src/components/ui/FancyDataTable'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageHeader from '@/src/components/ui/PageHeader'
import { getRolesWithDisplayNames } from '@/src/constants/UserRoles'
import { useNotImplemented } from '@/src/hooks/useNotImplemented'
import { useEnvironment, useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { getTranslatedRanges } from '@/src/libs/helpers/dates'
import { useDeleteUserMutation } from '@/src/queries/useDeleteUserMutation'
import { useGetUserAccountsQuery } from '@/src/queries/useGetUserAccountsQuery'
import { usePostBulkDeleteUsersMutation } from '@/src/queries/usePostBulkDeleteUsersMutation'
import { usePostBulkEditUsersMutation } from '@/src/queries/usePostBulkEditUsersMutation'
import { usePostUserUpsertMutation } from '@/src/queries/usePostUserUpsertMutation'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { AccountsRowData } from '@/src/stores/AccountsStore'
import AccountsColumnVisibilityAndOrderMenu from './AccountsColumnVisibilityAndOrderMenu'
import UserModal from './UserModal'

interface TagItem {
  id: string
  name: string
  variant: 'muted' | 'primary' | 'secondary' | 'destructive'
}
const ALLOW_FILTER_OF_HIDDEN_COLUMNS = false // Set to false to disable filtering of hidden columns (those filters will be auto-hidden and cleared when the column is hidden if this is set to false)
const CLEAR_ALL_FILTERS_BUTTON_ENABLED = false // Set to true to enable the "Clear All Filters" button
const SELECT_ROW_AFTER_ENSURING_VISIBILITY = false // set to true to automatically select the rows that are ensured to be visible (for example, after adding a new user)
const stringToTagItem = (
  value: string,
  variant: 'muted' | 'primary' | 'secondary' | 'destructive' = 'muted'
): TagItem => ({
  id: value,
  name: value,
  variant: variant
})
const stringToTagItemList = (
  values: string,
  variant: 'muted' | 'primary' | 'secondary' | 'destructive' = 'muted'
): TagItem[] => {
  return values
    .split(',')
    .map(type => type.trim())
    .filter(type => type) // Filter out empty strings
    .map(type => stringToTagItem(type, variant)) // Default variant is 'muted'
}
const renderValueTags = (
  {
    values,
    variant,
    tooltips
  }: {
    values: null | string | string[] | TagItem[]
    variant?: 'muted' | 'primary' | 'secondary' | 'destructive'
    tooltips?: Record<string, string>
  },
  displayIfEmpty: ReactNode = null
) => {
  if (!values) return displayIfEmpty
  const valuesArray: TagItem[] =
    typeof values === 'string'
      ? stringToTagItemList(values, variant)
      : Array.isArray(values) && values.every(item => typeof item === 'string')
        ? stringToTagItemList(values.join(','), variant)
        : Array.isArray(values) &&
            values.every(item => typeof item === 'object')
          ? (values as TagItem[])
          : []
  if (valuesArray.length === 0) return displayIfEmpty
  return (
    <BasicTagGroup<TagItem>
      items={valuesArray}
      className="pill-group"
      aria-label={'value'}
    >
      {(item: TagItem) =>
        tooltips?.[item.name] ? (
          <BasicTag key={item.id} variant={item.variant}>
            {item.name}
          </BasicTag>
        ) : (
          <BasicTag key={item.id} variant={item.variant}>
            {item.name}
          </BasicTag>
        )
      }
    </BasicTagGroup>
  )
}

export default observer(() => {
  const { t, tPlural, i18nHelpers } = useTypedI18n()
  const { handleNotImplemented } = useNotImplemented()
  const environment = useEnvironment()

  const { showConfirm } = useDialogContext()
  const deleteUserMutation = useDeleteUserMutation()
  const userUpsertMutation = usePostUserUpsertMutation()
  const bulkDeleteUsersMutation = usePostBulkDeleteUsersMutation()
  const bulkEditUsersMutation = usePostBulkEditUsersMutation()
  const { toast } = useToast()
  const { accountsStore } = useStores()

  const navigate = useNavigate()
  const matches = useMatches()
  const query = useGetUserAccountsQuery({})
  const gridRef = useRef<AgGridReact<AccountsRowData>>(null)
  const [lastQueryDataAsString, setLastQueryDataAsString] = useState<string>()
  const userAccountsRef = useRef<UserDomain.UserAccount[]>([])
  const [rowData, setRowData] = useState<AccountsRowData[]>([])
  const lastSignInFilterKey = accountsStore.lastSignInFilterKey
  const [selectedRowCount, setSelectedRowCount] = useState(0)
  const [editUser, setEditUser] = useState<UserDomain.UserAccount | null>(null)
  const [isUserModalLoading, setUserModalLoading] = useState(false)
  const [isUserModalOpen, setUserModalOpen] = useState(false)

  // Handle route-based modal opening
  useEffect(() => {
    const createMatch = matches.find(
      match => match.routeId === ROUTES.ACCOUNTS_ADD
    )
    const editMatch = matches.find(
      match => match.routeId === ROUTES.ACCOUNTS_EDIT
    )
    const bulkEditMatch = matches.find(
      match => match.routeId === ROUTES.ACCOUNTS_BULK_EDIT
    )

    if (createMatch) {
      setEditUser(null)
      setBulkEditUsers([])
      setUserModalOpen(true)
    } else if (editMatch) {
      // Extract user ID (email) from the route params and find the user
      const userId = editMatch.params?.userId
      if (userId && rowData.length) {
        // Decode the email from URL encoding
        const decodedEmail = decodeURIComponent(userId)
        const user = rowData.find(user => user.email === decodedEmail)
        if (user) {
          setEditUser(user.account)
          setBulkEditUsers([])
          setUserModalOpen(true)
        } else {
          //show 404 but as a toast, navigating back to main route after closing the toast
          toast({
            title: t('common.userNotFound'),
            description: t('common.userNotFoundWithEmail', {
              email: decodedEmail
            }),
            variant: 'destructive'
          })
          // Navigate back to main accounts route
          navigate({ to: ROUTES.ACCOUNTS })
        }
      }
    } else if (bulkEditMatch) {
      // Handle bulk edit route
      if (accountsStore.bulkEditUsers.length === 0) {
        navigate({ to: ROUTES.ACCOUNTS })
        console.warn(
          'No users selected for bulk edit, navigating back to main accounts page'
        )
        return
      }

      // Set the bulk edit users and open the modal
      setEditUser(null) // Clear single edit user to ensure bulk mode
      setUserModalOpen(true)
    } else if (isUserModalOpen) {
      // Close modal when navigating back to main route via browser navigation

      // Clear bulk edit users if we're closing a bulk edit modal
      if (accountsStore.bulkEditUsers.length > 0) {
        accountsStore.clearBulkEditUsers()
      }
      setUserModalLoading(false)
      setUserModalOpen(false)
      setTimeout(() => {
        setEditUser(null)
        // Clear bulk edit users if we had bulk edit users
        if (accountsStore.bulkEditUsers.length > 0) {
          accountsStore.clearBulkEditUsers()
        }
      }, 0)
    }
  }, [matches, isUserModalOpen, rowData, t, toast, navigate])

  const closeUserModal = () => {
    // Navigate back to main route
    navigate({ to: ROUTES.ACCOUNTS })
  }

  const removeUserOptimistically = (email: string) => {
    setRowData(prev => prev.filter(user => user.email !== email))
    // Also remove from the reference data
    userAccountsRef.current = userAccountsRef.current.filter(
      user => user.email !== email
    )
  }
  const displayAuthTypesList = (
    authTypes: LoginDomain.AuthenticationType[] | undefined
  ) => {
    if (!authTypes) return ''
    if (authTypes.length === 0) return ''
    return authTypes
      .map(authType => {
        return t(`common.authTypes.${authType}`)
      })
      .join(', ')
  }
  // Accepts an array of display names (already mapped upstream)
  function displayRoleList(roleDisplayNames: string[] | undefined): string {
    if (!roleDisplayNames || roleDisplayNames.length === 0) return ''

    return roleDisplayNames.join(', ')
  }
  const [selectedEmails, setSelectedEmails] = [
    accountsStore.selectedEmails,
    accountsStore.setSelectedEmails.bind(accountsStore)
  ]
  const [bulkEditUsers, setBulkEditUsers] = [
    accountsStore.bulkEditUsers,
    accountsStore.setBulkEditUsers.bind(accountsStore)
  ]
  const [selectedAuthTypes, setSelectedAuthTypes] = [
    accountsStore.selectedAuthTypes,
    accountsStore.setSelectedAuthTypes.bind(accountsStore)
  ]
  const [selectedStatuses, setSelectedStatuses] = [
    accountsStore.selectedStatuses,
    accountsStore.setSelectedStatuses.bind(accountsStore)
  ]
  const [selectedRoles, setSelectedRoles] = [
    accountsStore.selectedRoles,
    accountsStore.setSelectedRoles.bind(accountsStore)
  ]
  const [ensureEmailsVisible, setEnsureEmailsVisible] = [
    accountsStore.ensureEmailsVisible,
    accountsStore.setEnsureEmailsVisible.bind(accountsStore)
  ]
  const [
    suppressResetEnsureEmailsVisible,
    setSuppressResetEnsureEmailsVisible
  ] = [
    accountsStore.suppressResetEnsureEmailsVisible,
    accountsStore.setSuppressResetEnsureEmailsVisible.bind(accountsStore)
  ]
  //  const [newlyAddedUserEmail, setNewlyAddedUserEmail] = useState<string | null>(null)
  const [selectedLastSignInRange, setSelectedLastSignInRange] = [
    accountsStore.selectedLastSignInRange,
    accountsStore.setSelectedLastSignInRange.bind(accountsStore)
  ]
  const [filteredRowData, setFilteredRowData] = useState<AccountsRowData[]>([])
  const clearSorting = () => {
    if (gridRef.current?.api) {
      gridRef.current.api.applyColumnState({ defaultState: { sort: null } })
    }
  }
  const gotoFirstPage = () => {
    if (gridRef.current?.api) {
      gridRef.current.api.paginationGoToFirstPage()
    }
  }
  // Function to ensure a newly added user is visible at the top of the list
  const ensureUserVisibility = (emails: string[]) => {
    // Clear all filters that might hide the user
    clearAllFilters()
    // move to the first page
    gotoFirstPage()
    // Remove sorting to ensure the new user is at the top
    clearSorting()
    // Suppress the reset of ensureEmailsVisible to allow all updates to filters and sorting to complete
    setSuppressResetEnsureEmailsVisible(true)
    // set the ensureEmailsVisible state to the emails we want to ensure are visible
    setEnsureEmailsVisible(emails)
  }

  const confirmDeleteUser = async ({ email }: { email: string }) => {
    await showConfirm(
      <TypedTrans
        i18nKey="routes.config.accounts.deleteUserConfirm.content"
        values={{ email: email }}
      />,
      {
        title: t('routes.config.accounts.deleteUserConfirm.title'),
        confirmLabel: t(
          'routes.config.accounts.deleteUserConfirm.confirmLabel'
        ),
        cancelLabel: t('routes.config.accounts.deleteUserConfirm.cancelLabel'),
        className: 'min-w-[35rem]'
      }
    )
    const request = {
      email: email
    }
    try {
      await deleteUserMutation.mutateAsync(request)
      // a refetch of all the data should already be triggered by the mutation
      // but let's optimistically update the local state by removing the user
      removeUserOptimistically(email)
      toast({
        title: t('routes.config.accounts.deleteUserSuccessToast.title'),
        description: t(
          'routes.config.accounts.deleteUserSuccessToast.description',
          {
            email: email
          }
        ),
        variant: 'success'
      })
    } catch (error) {
      console.error('Error deleting user:', error)
      toast({
        title: t('routes.config.accounts.deleteUserErrorToast.title', {
          email: email
        }),
        description: t(
          'routes.config.accounts.deleteUserErrorToast.description',
          { email: email }
        ),
        variant: 'destructive'
      })
      return
    }
  }
  // Cell renderer for the actions column
  const ActionsMenu = (params: ICellRendererParams<AccountsRowData>) => {
    const { t } = useTypedI18n()
    const rowData = params.data

    if (!rowData) return null

    const handleEdit = () => {
      // Navigate to edit route with encoded email as userId
      const encodedEmail = encodeURIComponent(rowData.email)
      navigate({ to: `/config/accounts/${encodedEmail}/edit` })
    }
    const handleDelete = () => {
      confirmDeleteUser({ email: rowData.email })
    }

    return (
      <div className="w-full text-end pt-1">
        <BasicMenu
          icon={<MoreVertical size={16} />}
          variant="ghost"
          size="sm"
          tooltip={{
            content: t('routes.config.accounts.rowActionsMenu.tooltip'),
            trigger: { isDisabled: true }
          }}
          testIdKey={
            TestSelectors.pages.AccountsRouteSelectors.dataTable.rowActionsMenu
              .container
          }
        >
          <MenuItem
            id={
              TestSelectors.pages.AccountsRouteSelectors.dataTable
                .rowActionsMenu.keys.edit
            }
            onAction={handleEdit}
          >
            {t('common.labels.edit')}
          </MenuItem>
          <MenuItem
            id={
              TestSelectors.pages.AccountsRouteSelectors.dataTable
                .rowActionsMenu.keys.delete
            }
            onAction={handleDelete}
          >
            {t('common.labels.delete')}
          </MenuItem>
        </BasicMenu>
      </div>
    )
  }
  // State for controlling which filters are visible
  const visibleFilters = accountsStore.visibleFilters
  const updateVisibleFilter =
    accountsStore.updateVisibleFilter.bind(accountsStore)

  const userToRowData = (user: UserDomain.UserAccount): AccountsRowData => {
    const roleDisplayNames = user.roles
      ? user.roles.map(role => {
          const found = getRolesWithDisplayNames(t).find(r => r.id === role)
          return found ? found.name : role
        })
      : []

    return {
      email: user.email,
      role: displayRoleList(roleDisplayNames),
      lastSignIn: (user.lastSignIn && new Date(user.lastSignIn)) || undefined,
      authType: displayAuthTypesList(user.authTypes),
      status: user.active,
      account: user,
      // only defined for `actions` column
      actions: ''
    }
  }
  const usersToRowData = (
    users: UserDomain.UserAccount[]
  ): AccountsRowData[] => {
    return users.map(user => userToRowData(user))
  }

  useEffect(() => {
    if (query.data) {
      // Store the raw data in the ref
      userAccountsRef.current = query.data

      const asString = JSON.stringify(query.data) //Note: this is a simple way to compare objects, but it may not be the most efficient for large datasets
      // Only update if the data is actually different
      if (asString !== lastQueryDataAsString) {
        setLastQueryDataAsString(asString)
        // Convert the data to rowData format
        // and set it in the state
        setRowData(usersToRowData(query.data))
      }
    } else if (rowData.length > 0) {
      setRowData([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data])

  // Apply filters when selectedEmails, selectedAuthTypes, selectedStatuses, selectedRoles, or selectedLastSignInRange changes
  useEffect(() => {
    // If rowData changes independently, don't reset ensureEmailsVisible
    // (Data refresh shouldn't disrupt ensureEmailsVisible)
    let filtered = rowData

    // Apply email filter if any emails are selected
    if (selectedEmails.length > 0) {
      filtered = filtered.filter(row => selectedEmails.includes(row.email))
    }

    // Apply auth type filter if any auth types are selected
    if (selectedAuthTypes.length > 0) {
      filtered = filtered.filter(row => {
        // Since authType could be a comma-separated string of types,
        // we need to check if any of the selected auth types are included
        const rowAuthTypes = row.authType.split(', ')
        return selectedAuthTypes.some(selected =>
          rowAuthTypes.includes(selected)
        )
      })
    }

    // Apply status filter if any statuses are selected
    if (selectedStatuses.length > 0) {
      filtered = filtered.filter(row => {
        const statusString = row.status
          ? t('common.status.enabled')
          : t('common.status.disabled')
        return selectedStatuses.includes(statusString)
      })
    }

    // Apply role filter if any roles are selected
    if (selectedRoles.length > 0) {
      filtered = filtered.filter(row => {
        // Since role could be a comma-separated string of roles,
        // we need to check if any of the selected roles are included
        const rowRoles = row.role.split(', ')
        return selectedRoles.some(selected => rowRoles.includes(selected))
      })
    }

    // Apply date range filter if date range is selected
    if (selectedLastSignInRange) {
      filtered = filtered.filter(row => {
        // Skip rows without lastSignIn
        if (!row.lastSignIn) return false

        // Convert CalendarDate to native Date for comparison
        const startDate = new Date(selectedLastSignInRange.start.toString())
        const endDate = new Date(selectedLastSignInRange.end.toString())
        // Add one day to endDate to make the range inclusive
        endDate.setDate(endDate.getDate() + 1)

        // Check if the lastSignIn date falls within the selected range
        return row.lastSignIn >= startDate && row.lastSignIn < endDate
      })
    }

    // apply a special sort order to ensure the passed-in emails are at the top
    if (ensureEmailsVisible && ensureEmailsVisible.length > 0) {
      // Create a temporary data array that we can sort manually

      const emailsSet = new Set(ensureEmailsVisible)

      // Sort the array to prioritize our specified emails
      filtered.sort((a, b) => {
        const isEmailAInList = emailsSet.has(a.email)
        const isEmailBInList = emailsSet.has(b.email)

        // If one is in the list but not the other, prioritize the one in the list
        if (isEmailAInList && !isEmailBInList) return -1
        if (!isEmailAInList && isEmailBInList) return 1

        // If both or neither are in the list, use alphabetical sorting
        return a.email.localeCompare(b.email)
      })
      setTimeout(() => {
        setSuppressResetEnsureEmailsVisible(false)
      }, 1000) // Reset after 1 second to allow all updates to filters and sorting to complete
      if (SELECT_ROW_AFTER_ENSURING_VISIBILITY) {
        setTimeout(() => {
          if (gridRef.current?.api) {
            //if there is no selection yet
            if (gridRef.current.api.getSelectedNodes().length === 0) {
              // select the rows that match the ensureEmailsVisible list
              gridRef.current.api.forEachNode(node => {
                if (node.data && emailsSet.has(node.data.email)) {
                  node.setSelected(true)
                }
              })
            }
          }
        }, 0) // Use setTimeout to ensure the grid is ready before selecting rows
      }
    }
    setFilteredRowData(filtered)
  }, [
    selectedEmails,
    selectedAuthTypes,
    selectedStatuses,
    selectedRoles,
    selectedLastSignInRange,
    rowData,
    ensureEmailsVisible,
    t
  ])

  // Track previous filter values to detect actual changes
  const prevFiltersRef = useRef({
    emails: selectedEmails,
    authTypes: selectedAuthTypes,
    statuses: selectedStatuses,
    roles: selectedRoles,
    lastSignIn: selectedLastSignInRange
  })

  // Reset current page when filters actually change (not just on initial load)
  useEffect(() => {
    const prev = prevFiltersRef.current
    const hasFilterChanged =
      JSON.stringify(prev.emails) !== JSON.stringify(selectedEmails) ||
      JSON.stringify(prev.authTypes) !== JSON.stringify(selectedAuthTypes) ||
      JSON.stringify(prev.statuses) !== JSON.stringify(selectedStatuses) ||
      JSON.stringify(prev.roles) !== JSON.stringify(selectedRoles) ||
      JSON.stringify(prev.lastSignIn) !==
        JSON.stringify(selectedLastSignInRange)

    // Only reset if filters actually changed and not during user visibility navigation
    if (
      hasFilterChanged &&
      (!ensureEmailsVisible || ensureEmailsVisible.length === 0)
    ) {
      accountsStore.resetCurrentPageOnDataChange()
    }

    // Update the ref with current values
    prevFiltersRef.current = {
      emails: selectedEmails,
      authTypes: selectedAuthTypes,
      statuses: selectedStatuses,
      roles: selectedRoles,
      lastSignIn: selectedLastSignInRange
    }
  }, [
    selectedEmails,
    selectedAuthTypes,
    selectedStatuses,
    selectedRoles,
    selectedLastSignInRange,
    accountsStore,
    ensureEmailsVisible
  ])
  const roleTooltips: Record<string, string> = {}
  getRolesWithDisplayNames(t).forEach(roleObj => {
    roleTooltips[roleObj.name] = roleObj.description
  })

  // Initialize the store's column definitions
  useEffect(() => {
    const initialColDefs: ColDef<AccountsRowData>[] = [
      {
        field: 'email',
        minWidth: 300, // minimum to prevent over-shrinking
        flex: 10,
        headerName: t('routes.config.accounts.columns.email.headerName')
      },
      {
        field: 'role',
        width: 150,
        filter: false,
        headerName: t('routes.config.accounts.columns.role.headerName'),
        cellRenderer: (p: ICellRendererParams<AccountsRowData>) => {
          if (!p.value) return null
          // Split the comma-separated string of auth types
          return renderValueTags({ values: p.value, tooltips: roleTooltips })
        }
      },
      {
        field: 'lastSignIn',
        width: 190,
        headerName: t('routes.config.accounts.columns.lastSignIn.headerName'),
        cellRenderer: (
          p: ICellRendererParams<AccountsRowData, Date | undefined>
        ) => {
          const date = p.value
          return date
            ? `${date.toLocaleDateString()}, ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
            : ''
        }
      },
      {
        field: 'authType',
        width: 230,
        headerName: t('routes.config.accounts.columns.authType.headerName'),
        cellRenderer: (p: ICellRendererParams<AccountsRowData>) => {
          if (!p.value) return null
          // Split the comma-separated string of auth types
          return renderValueTags({ values: p.value })
        }
      },
      {
        field: 'status',
        width: 100,
        headerName: t('routes.config.accounts.columns.status.headerName'),
        cellRenderer: (p: ICellRendererParams<AccountsRowData>) => (
          <Status
            isEnabled={p.value}
            rightLabel={
              p.value ? t('common.status.enabled') : t('common.status.disabled')
            }
          />
        )
      },
      {
        colId: 'actions',
        minWidth: 60,
        flex: 1,
        headerName: t('routes.config.accounts.columns.actions.headerName'),
        headerComponent: () => (
          <AccountsColumnVisibilityAndOrderMenu gridRef={gridRef} />
        ),
        cellRenderer: ActionsMenu,
        sortable: false,
        filter: false,
        resizable: false
      }
    ]

    // Set the column definitions in the store
    accountsStore.setColDefs(initialColDefs)
  }, [t, accountsStore])

  // Use colDefs from the store - override the computed one
  const colDefs = accountsStore.colDefs

  const handleRowSelected = (event: RowSelectedEvent) => {
    if (!gridRef.current?.api) return
    const selectedNodes = gridRef.current.api.getSelectedNodes()
    setSelectedRowCount(selectedNodes.length)
  }

  // Handler for pagination changes
  const handlePaginationChanged = () => {
    resetEnsureEmailsVisible()
  }

  // Handler for filter model changes
  const handleFilterChanged = () => {
    resetEnsureEmailsVisible()
  }

  // Filter clearing functions - use store methods
  const clearEmailFilter = accountsStore.clearEmailFilter.bind(accountsStore)
  const clearAuthTypeFilter =
    accountsStore.clearAuthTypeFilter.bind(accountsStore)
  const clearStatusFilter = accountsStore.clearStatusFilter.bind(accountsStore)
  const clearRoleFilter = accountsStore.clearRoleFilter.bind(accountsStore)
  const clearLastSignInFilter =
    accountsStore.clearLastSignInFilter.bind(accountsStore)
  const clearAllFilters = accountsStore.clearAllFilters.bind(accountsStore)
  const resetEnsureEmailsVisible =
    accountsStore.resetEnsureEmailsVisible.bind(accountsStore)

  useEffect(() => {
    //when visible filters change, ensure the hidden filters are cleared
    if (!visibleFilters.authType) clearAuthTypeFilter()
    if (!visibleFilters.status) clearStatusFilter()
    if (!visibleFilters.role) clearRoleFilter()
    if (!visibleFilters.lastSignIn) clearLastSignInFilter()
  }, [
    visibleFilters,
    clearAuthTypeFilter,
    clearStatusFilter,
    clearRoleFilter,
    clearLastSignInFilter
  ])
  const handleEditSelectedUsers = () => {
    if (!gridRef.current?.api) return
    const selectedRows = gridRef.current.api.getSelectedRows()
    if (selectedRows.length === 0) {
      // If no rows selected, show alert or notification
      toast({
        title: t('routes.config.accounts.bulkEdit.noSelection.title'),
        description: t(
          'routes.config.accounts.bulkEdit.noSelection.description'
        ),
        variant: 'destructive'
      })
      return
    }

    // Store the selected users in the store to preserve across route navigation
    const selectedUsers = selectedRows.map(row => row.account)
    setBulkEditUsers(selectedUsers)

    // Navigate to the bulk edit route
    navigate({ to: ROUTES.ACCOUNTS_BULK_EDIT })
  }
  const getColumnsExcludingActions = (): string[] => {
    if (!gridRef.current?.api) return []
    const api = gridRef.current.api
    // Get all displayed columns except the actions column
    const displayedColumns = api.getAllDisplayedColumns()
    return displayedColumns
      .filter(col => col.getColId() !== 'actions') // Exclude the actions column
      .map(col => col.getColId()) // Get the column IDs
  }

  const handleExportCSV = () => {
    if (gridRef.current?.api) {
      // If rows are selected, export only those rows, otherwise export all
      const selectedRows = gridRef.current.api.getSelectedRows()
      const fileName = `${t('routes.config.accounts.title')}_${new Date().toISOString().split('T')[0]}.csv`

      // Get all displayed columns except the actions column
      const columnsToExport = getColumnsExcludingActions()

      if (selectedRows.length > 0) {
        // Export only selected rows
        gridRef.current.api.exportDataAsCsv({
          fileName,
          onlySelected: true,
          allColumns: false, // Only export visible columns
          columnKeys: columnsToExport // Exclude actions column
        })
      } else {
        // Export all rows
        gridRef.current.api.exportDataAsCsv({
          fileName,
          allColumns: false, // Only export visible columns
          columnKeys: columnsToExport // Exclude actions column
        })
      }
    }
  }

  const handleDeleteSelectedUsers = async () => {
    if (gridRef.current?.api) {
      const selectedRows = gridRef.current.api.getSelectedRows()
      if (!selectedRows.length) {
        console.warn('Please select at least one user to delete')
        return
      }

      const emails = selectedRows.map(row => row.email)
      try {
        await showConfirm(
          t('routes.config.accounts.bulkDeleteUsers.description_other'),
          {
            title: t('routes.config.accounts.bulkDeleteUsers.title_other'),
            confirmLabel: t(
              'routes.config.accounts.bulkDeleteUsers.confirmLabel_other'
            ),
            cancelLabel: t('common.labels.cancel'),
            className: 'min-w-[560px]'
          }
        )

        await bulkDeleteUsersMutation.mutateAsync({ emails })

        // Optimistically update UI by removing deleted users
        emails.forEach(email => removeUserOptimistically(email))

        toast({
          title: t(
            'routes.config.accounts.bulkDeleteUsers.success.title_other'
          ),
          description: t(
            'routes.config.accounts.bulkDeleteUsers.success.description_other',
            {
              count: emails.length
            }
          ),
          variant: 'success'
        })
      } catch (error) {
        if (error instanceof Error) {
          if (
            error.message.includes('cancelled') ||
            error.name === 'DialogCancelledError' ||
            error.name === 'CancelError'
          ) {
            return
          }
        }

        toast({
          title: t(
            'routes.config.accounts.bulkDeleteUsers.failure.title_other'
          ),
          description: t(
            'routes.config.accounts.bulkDeleteUsers.failure.description_other'
          ),
          variant: 'destructive'
        })
      }
    }
  }

  const handleUpsertUser = (userData: {
    email: string
    role: string
    active: boolean
  }) => {
    setUserModalLoading(true)

    // Downcase email to be consistent with middleware and allow optimistic insert to sort properly
    userData.email = userData.email.trim().toLowerCase()

    const request: UserDomain.UserUpsertRequest = {
      user: {
        email: userData.email,
        roles: [userData.role as UserDomain.UserRoleEnum],
        active: userData.active
      }
    }
    const mode = editUser ? 'edit' : 'add'

    userUpsertMutation.mutate(request, {
      onSuccess: () => {
        toast({
          title: t(`routes.config.accounts.userModal.${mode}.success.title`),
          ...(!editUser
            ? {
                description: (
                  <TypedTrans
                    i18nKey={`routes.config.accounts.userModal.${mode}.success.description`}
                    values={{ email: userData.email }}
                  />
                )
              }
            : {}),
          variant: 'success'
        })
        // optimistically update the UI
        if (editUser) {
          // Update existing user in the rowData
          setRowData(prev =>
            prev.map(row =>
              row.email === userData.email
                ? ({
                    ...row,
                    role: displayRoleList([
                      getRolesWithDisplayNames(t).find(
                        r => r.id === userData.role
                      )?.name || userData.role
                    ]),
                    status: userData.active,
                    account: {
                      ...row.account,
                      roles: [userData.role as UserDomain.UserRoleEnum],
                      active: userData.active
                    }
                  } as AccountsRowData)
                : row
            )
          )
          // Also update in the reference data
          userAccountsRef.current = userAccountsRef.current.map(user =>
            user.email === userData.email
              ? {
                  ...user,
                  roles: [userData.role as UserDomain.UserRoleEnum],
                  active: userData.active
                }
              : user
          )
        } else {
          // Create a new user object to add to rowData
          const newUser: UserDomain.UserAccount = {
            name: 'Unknown',
            email: userData.email,
            roles: [userData.role as UserDomain.UserRoleEnum],
            active: userData.active,
            lastSignIn: undefined // New users have no last sign-in
          }

          // Add to the raw data reference
          userAccountsRef.current = [...userAccountsRef.current, newUser]

          // Add to the row data for display
          setRowData(prev => [...prev, userToRowData(newUser)])

          // Make sure the newly added user is visible
          ensureUserVisibility([userData.email])
        }

        // Close the modal and reset loading state
        closeUserModal()
        setUserModalLoading(false)
      },
      onError: () => {
        setUserModalLoading(false)
        toast({
          title: t(`routes.config.accounts.userModal.${mode}.failure.title`),
          description: t(
            `routes.config.accounts.userModal.${mode}.failure.description`
          ),
          variant: 'destructive'
        })
      }
    })
  }

  // Handle removing a user from the bulk edit list
  const handleRemoveUserFromBulkEdit = (email: string) => {
    const updatedUsers = bulkEditUsers.filter(user => user.email !== email)
    setBulkEditUsers(updatedUsers)

    // If no users left in bulk edit, close the modal
    if (updatedUsers.length === 0) {
      closeUserModal()
    }
  }

  const handleBulkEditUsers = (userData: {
    userEmails: string[]
    role: string
    active: boolean
  }) => {
    setUserModalLoading(true)

    const request = {
      emails: userData.userEmails,
      properties: {
        roles: [userData.role as UserDomain.UserRoleEnum],
        active: userData.active
      }
    }

    bulkEditUsersMutation.mutate(request, {
      onSuccess: () => {
        toast({
          title: t('routes.config.accounts.userModal.bulkEdit.success.title'),
          description: t(
            'routes.config.accounts.userModal.bulkEdit.success.description',
            {
              count: userData.userEmails.length
            }
          ),
          variant: 'success'
        })
        closeUserModal()
        setUserModalLoading(false)
        setBulkEditUsers([])
        // Optimistically update the UI
        setRowData(prev =>
          prev.map(row => {
            if (userData.userEmails.includes(row.email)) {
              return {
                ...row,
                role: displayRoleList([
                  getRolesWithDisplayNames(t).find(r => r.id === userData.role)
                    ?.name || userData.role
                ]),
                status: userData.active,
                account: {
                  ...row.account,
                  roles: [userData.role as UserDomain.UserRoleEnum],
                  active: userData.active
                }
              } as AccountsRowData
            }
            return row
          })
        )
        // Also update in the reference data
        userAccountsRef.current = userAccountsRef.current.map(user => {
          if (userData.userEmails.includes(user.email)) {
            return {
              ...user,
              roles: [userData.role as UserDomain.UserRoleEnum],
              active: userData.active
            } as UserDomain.UserAccount
          }
          return user
        })
      },
      onError: () => {
        setUserModalLoading(false)
        toast({
          title: t('routes.config.accounts.userModal.bulkEdit.failure.title'),
          description: t(
            'routes.config.accounts.userModal.bulkEdit.failure.description'
          ),
          variant: 'destructive'
        })
      }
    })
  }

  const hasSelectedRows = selectedRowCount > 0

  // Create email options for the filter
  const emailOptions = useMemo(() => {
    return rowData.map(user => ({
      email: user.email
    }))
  }, [rowData])

  // Create auth type options for the filter
  const authTypeOptions = useMemo(() => {
    // Extract unique auth types
    const authTypesSet = new Set<string>()

    rowData.forEach(user => {
      if (user.authType) {
        // Split by comma since one user can have multiple auth types
        user.authType.split(', ').forEach(type => {
          if (type) authTypesSet.add(type)
        })
      }
    })

    // Convert to array of option objects
    return Array.from(authTypesSet).map(type => ({
      type
    }))
  }, [rowData])

  // Create status options for the filter
  const statusOptions = useMemo(() => {
    return [
      { status: t('common.status.enabled') },
      { status: t('common.status.disabled') }
    ]
  }, [])

  // Create role options for the filter
  const roleOptions = useMemo(() => {
    // Extract unique roles
    const rolesSet = new Set<string>()

    rowData.forEach(user => {
      if (user.role) {
        // Split by comma since one user can have multiple roles
        user.role.split(', ').forEach(role => {
          if (role) rolesSet.add(role)
        })
      }
    })

    // Convert to array of option objects
    return Array.from(rolesSet).map(role => ({
      role
    }))
  }, [rowData])

  const showAddUser = true // add any logic here to show/hide the add user button, such as user permissions
  const iconClassName = 'w-[1.25rem] h-[1.25rem]'
  const exportTypes = []
  exportTypes.push('csv')
  const exportAllAsCSV = () => {
    if (gridRef.current?.api) {
      // Get all displayed columns except the actions column
      const columnsToExport = gridRef.current.api
        .getAllDisplayedColumns()
        .filter(column => column.getColId() !== 'actions')
        .map(column => column.getColId())

      gridRef.current.api.exportDataAsCsv({
        fileName: `${t('routes.config.accounts.title')}_${new Date().toISOString().split('T')[0]}.csv`,
        allColumns: false, // Only export visible columns
        onlySelected: false, // Export all rows, regardless of selection
        columnKeys: columnsToExport // Exclude actions column
      })
    }
  }
  const handleExport = (type: string) => {
    switch (type) {
      case 'csv':
        return exportAllAsCSV()
    }
    handleNotImplemented({
      feature: type.toUpperCase()
    })
  }

  // Helper function to check if a column is currently visible using the store's reactive state
  const isColumnVisible = (fieldName: keyof AccountsRowData): boolean => {
    return accountsStore.columnVisibility[fieldName] ?? true
  }

  // Simplified filter allowed states - now based only on whether there's data, not column visibility
  const filterAllowedStates = useMemo(() => {
    return {
      authTypeFilterAllowed: authTypeOptions.length > 0,
      statusFilterAllowed: statusOptions.length > 0,
      roleFilterAllowed: roleOptions.length > 0,
      lastSignInFilterAllowed: rowData.some(
        user => user.lastSignIn !== undefined
      )
    }
  }, [
    authTypeOptions.length,
    statusOptions.length,
    roleOptions.length,
    rowData
  ])

  const {
    authTypeFilterAllowed,
    statusFilterAllowed,
    roleFilterAllowed,
    lastSignInFilterAllowed
  } = filterAllowedStates

  const showEmailFilter = emailOptions.length > 0
  const showAuthTypeFilter = authTypeFilterAllowed && visibleFilters.authType
  const showStatusFilter = statusFilterAllowed && visibleFilters.status
  const showRoleFilter = roleFilterAllowed && visibleFilters.role
  const showLastSignInFilter =
    lastSignInFilterAllowed && visibleFilters.lastSignIn
  const showFilters =
    showEmailFilter ||
    showAuthTypeFilter ||
    showStatusFilter ||
    showRoleFilter ||
    showLastSignInFilter

  // Always show the add filter button if there are any filters available (regardless of column visibility)
  const showAddOrRemoveFilterOptionsButton =
    authTypeFilterAllowed ||
    statusFilterAllowed ||
    roleFilterAllowed ||
    lastSignInFilterAllowed

  if (query.error) {
    throw query.error
  }
  return (
    <Page
      breadcrumb={{
        label: t('routes.config.accounts.title'),
        navigation: ROUTES.ACCOUNTS
      }}
    >
      <PageContent
        className="gap-4 h-full"
        testIdKey={TestSelectors.pages.AccountsRouteSelectors.container}
      >
        <PageHeader
          title={t('routes.config.accounts.title')}
          instructions={t('routes.config.accounts.description')}
          testIdKey={TestSelectors.pages.AccountsRouteSelectors.pageHeader}
          rightSlot={
            <BasicMenu
              testIdKey={
                TestSelectors.pages.AccountsRouteSelectors.universalMenu
              }
              variant="ghost"
              size="icon"
            >
              <MenuSubTrigger>
                <MenuItem
                  id={TestSelectors.pages.AccountsRouteSelectors.exportButton}
                >
                  <DownloadIcon
                    data-testid={
                      TestSelectors.pages.AccountsRouteSelectors
                        .exportButtonIcon
                    }
                    className={iconClassName}
                  />
                  <span
                    data-testid={
                      TestSelectors.pages.AccountsRouteSelectors
                        .exportButtonLabel
                    }
                  >
                    {t('routes.config.accounts.menu.export.button')}
                  </span>
                </MenuItem>
                <MenuPopover>
                  <Menu>
                    {exportTypes.map(type => (
                      <MenuItem
                        key={type}
                        id={`export-menu-item-${type}`}
                        onAction={() => handleExport(type)}
                      >
                        {type.toUpperCase()}
                      </MenuItem>
                    ))}
                  </Menu>
                </MenuPopover>
              </MenuSubTrigger>
            </BasicMenu>
          }
        />
        <div className="rounded-lg flex flex-col flex-1 screen:overflow-auto screen:p-4 bg-white dark:bg-[#3A3A3A] dark:text-[#F5F5F5]">
          <div className="flex flex-wrap gap-2 justify-between items-center mb-4">
            {showFilters && (
              <div className="flex flex-col lg:flex-row print:flex-row xl:flex-wrap gap-2 lg:items-center min-h-9">
                {showEmailFilter && (
                  <BasicPicker
                    isHighlighted={selectedEmails.length > 0}
                    size="sm"
                    options={emailOptions}
                    optionKey="email"
                    optionLabel="email"
                    placeholder={t(
                      'routes.config.accounts.filters.email.placeholder'
                    )}
                    aria-label={t(
                      'routes.config.accounts.filters.email.placeholder'
                    )}
                    selectedCountLabel={count =>
                      t(
                        'routes.config.accounts.filters.email.selectedCountLabel',
                        { count }
                      )
                    }
                    totalCountLabel={count =>
                      tPlural(
                        `routes.config.accounts.filters.email.totalCountLabel`,
                        {
                          count
                        }
                      )
                    }
                    selectedIds={selectedEmails}
                    onChange={selectedItems => {
                      setSelectedEmails(selectedItems.map(item => item.email))
                      resetEnsureEmailsVisible()
                    }}
                    renderTriggerLabel={({ selectedItems, totalSelected }) => {
                      return tPlural(
                        `routes.config.accounts.filters.email.activeFilterLabel`,
                        {
                          count: totalSelected,
                          first: selectedItems[0]?.email
                        }
                      )
                    }}
                    testIdKey={
                      TestSelectors.pages.AccountsRouteSelectors.filters
                        .emailFilter
                    }
                  />
                )}

                {showAuthTypeFilter && (
                  <BasicPicker
                    isHighlighted={selectedAuthTypes.length > 0}
                    size="sm"
                    options={authTypeOptions}
                    optionKey="type"
                    optionLabel="type"
                    placeholder={t(
                      'routes.config.accounts.filters.authType.placeholder'
                    )}
                    aria-label={t(
                      'routes.config.accounts.filters.authType.placeholder'
                    )}
                    selectedCountLabel={count =>
                      t(
                        'routes.config.accounts.filters.authType.selectedCountLabel',
                        { count }
                      )
                    }
                    totalCountLabel={count =>
                      tPlural(
                        `routes.config.accounts.filters.authType.totalCountLabel`,
                        { count }
                      )
                    }
                    renderTriggerLabel={({ selectedItems, totalSelected }) =>
                      tPlural(
                        `routes.config.accounts.filters.authType.activeFilterLabel`,
                        {
                          count: totalSelected,
                          first: selectedItems[0]?.type
                        }
                      )
                    }
                    selectedIds={selectedAuthTypes}
                    onChange={selectedItems => {
                      setSelectedAuthTypes(selectedItems.map(item => item.type))
                      resetEnsureEmailsVisible()
                    }}
                    testIdKey={
                      TestSelectors.pages.AccountsRouteSelectors.filters
                        .authTypeFilter
                    }
                  />
                )}

                {showStatusFilter && (
                  <BasicPicker
                    isHighlighted={selectedStatuses.length > 0}
                    size="sm"
                    options={statusOptions}
                    optionKey="status"
                    optionLabel="status"
                    placeholder={t(
                      'routes.config.accounts.filters.status.placeholder'
                    )}
                    aria-label={t(
                      'routes.config.accounts.filters.status.placeholder'
                    )}
                    selectedCountLabel={count =>
                      t(
                        'routes.config.accounts.filters.status.selectedCountLabel',
                        { count }
                      )
                    }
                    totalCountLabel={count =>
                      tPlural(
                        `routes.config.accounts.filters.status.totalCountLabel`,
                        {
                          count
                        }
                      )
                    }
                    renderTriggerLabel={({ selectedItems, totalSelected }) =>
                      tPlural(
                        `routes.config.accounts.filters.status.activeFilterLabel`,
                        {
                          count: totalSelected,
                          first: selectedItems[0]?.status
                        }
                      )
                    }
                    selectedIds={selectedStatuses}
                    onChange={selectedItems => {
                      setSelectedStatuses(
                        selectedItems.map(item => item.status)
                      )
                      resetEnsureEmailsVisible()
                    }}
                    testIdKey={
                      TestSelectors.pages.AccountsRouteSelectors.filters
                        .statusFilter
                    }
                  />
                )}

                {showRoleFilter && (
                  <BasicPicker
                    isHighlighted={selectedRoles.length > 0}
                    size="sm"
                    options={roleOptions}
                    optionKey="role"
                    optionLabel="role"
                    placeholder={t(
                      'routes.config.accounts.filters.role.placeholder'
                    )}
                    aria-label={t(
                      'routes.config.accounts.filters.role.placeholder'
                    )}
                    selectedCountLabel={count =>
                      t(
                        'routes.config.accounts.filters.role.selectedCountLabel',
                        { count }
                      )
                    }
                    totalCountLabel={count =>
                      t(
                        'routes.config.accounts.filters.role.totalCountLabel_other',
                        {
                          count
                        }
                      )
                    }
                    renderTriggerLabel={({ selectedItems, totalSelected }) =>
                      tPlural(
                        `routes.config.accounts.filters.role.activeFilterLabel`,
                        {
                          count: totalSelected,
                          first: selectedItems[0]?.role
                        }
                      )
                    }
                    selectedIds={selectedRoles}
                    onChange={selectedItems => {
                      setSelectedRoles(selectedItems.map(item => item.role))
                      resetEnsureEmailsVisible()
                    }}
                    testIdKey={
                      TestSelectors.pages.AccountsRouteSelectors.filters
                        .roleFilter
                    }
                  />
                )}

                {showLastSignInFilter && (
                  <span
                    data-testid={
                      TestSelectors.pages.AccountsRouteSelectors.filters
                        .lastSignInFilter
                    }
                  >
                    <BasicDateRangePicker<StandardRangeId>
                      key={lastSignInFilterKey}
                      isHighlighted={!!selectedLastSignInRange}
                      size="sm"
                      groupByYear
                      buttonAriaLabel={t(
                        'routes.config.accounts.filters.lastSignIn.label'
                      )}
                      value={selectedLastSignInRange}
                      defaultRangeId="custom"
                      onChange={(range: RangeValue<CalendarDate> | null) => {
                        setSelectedLastSignInRange(range)
                        resetEnsureEmailsVisible()
                      }}
                      ranges={getTranslatedRanges(i18nHelpers)}
                      customRangeLabel={t(
                        'routes.config.accounts.filters.lastSignIn.customRangeLabel'
                      )}
                      wrapperProps={{ className: 'w-fit' }}
                      showClearButton={!!selectedLastSignInRange}
                    />
                  </span>
                )}

                {/* Add filter button */}
                {showAddOrRemoveFilterOptionsButton && (
                  <div className="relative">
                    {/* Filter popover */}
                    <PopoverTrigger>
                      <Button
                        size="sm"
                        variant="outline"
                        className="px-2"
                        iconBefore={<PlusIcon size={16} />}
                        aria-label={t('common.labels.addFilter')}
                        testIdKey={
                          TestSelectors.pages.AccountsRouteSelectors.filters
                            .addFilterButton
                        }
                      />
                      <Popover
                        data-testid={
                          TestSelectors.pages.AccountsRouteSelectors.filters
                            .filterPopover
                        }
                      >
                        <PopoverDialog>
                          <div className="flex flex-col gap-2">
                            {authTypeFilterAllowed && (
                              <BasicCheckbox
                                testIdKey="auth-type"
                                isSelected={visibleFilters.authType}
                                onChange={isSelected => {
                                  updateVisibleFilter('authType', isSelected)
                                  // Show the column if the filter is being checked and the column is hidden
                                  if (
                                    isSelected &&
                                    !accountsStore.columnVisibility.authType
                                  ) {
                                    accountsStore.setColumnVisibility(
                                      'authType',
                                      true
                                    )
                                  }
                                }}
                              >
                                {t(
                                  'routes.config.accounts.filters.authType.placeholder'
                                )}
                              </BasicCheckbox>
                            )}
                            {statusFilterAllowed && (
                              <BasicCheckbox
                                testIdKey="status"
                                isSelected={visibleFilters.status}
                                onChange={isSelected => {
                                  updateVisibleFilter('status', isSelected)
                                  // Show the column if the filter is being checked and the column is hidden
                                  if (
                                    isSelected &&
                                    !accountsStore.columnVisibility.status
                                  ) {
                                    accountsStore.setColumnVisibility(
                                      'status',
                                      true
                                    )
                                  }
                                }}
                              >
                                {t(
                                  'routes.config.accounts.filters.status.placeholder'
                                )}
                              </BasicCheckbox>
                            )}
                            {roleFilterAllowed && (
                              <BasicCheckbox
                                testIdKey="role"
                                isSelected={visibleFilters.role}
                                onChange={isSelected => {
                                  updateVisibleFilter('role', isSelected)
                                  // Show the column if the filter is being checked and the column is hidden
                                  if (
                                    isSelected &&
                                    !accountsStore.columnVisibility.role
                                  ) {
                                    accountsStore.setColumnVisibility(
                                      'role',
                                      true
                                    )
                                  }
                                }}
                              >
                                {t(
                                  'routes.config.accounts.filters.role.placeholder'
                                )}
                              </BasicCheckbox>
                            )}
                            {lastSignInFilterAllowed && (
                              <BasicCheckbox
                                testIdKey="last-sign-in"
                                isSelected={visibleFilters.lastSignIn}
                                onChange={isSelected => {
                                  updateVisibleFilter('lastSignIn', isSelected)
                                  // Show the column if the filter is being checked and the column is hidden
                                  if (
                                    isSelected &&
                                    !accountsStore.columnVisibility.lastSignIn
                                  ) {
                                    accountsStore.setColumnVisibility(
                                      'lastSignIn',
                                      true
                                    )
                                  }
                                }}
                              >
                                {t(
                                  'routes.config.accounts.filters.lastSignIn.label'
                                )}
                              </BasicCheckbox>
                            )}
                          </div>
                        </PopoverDialog>
                      </Popover>
                    </PopoverTrigger>
                  </div>
                )}

                {CLEAR_ALL_FILTERS_BUTTON_ENABLED &&
                  (selectedEmails.length > 0 ||
                    selectedAuthTypes.length > 0 ||
                    selectedStatuses.length > 0 ||
                    selectedRoles.length > 0 ||
                    selectedLastSignInRange !== null) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      iconBefore={<FilterXIcon />}
                      onClick={clearAllFilters}
                      data-testid={
                        TestSelectors.pages.AccountsRouteSelectors.filters
                          .clearAllFiltersButton
                      }
                    >
                      {t('common.labels.clearAllFilters')}
                    </Button>
                  )}
              </div>
            )}

            <div className="flex flex-wrap justify-end items-center gap-4 min-h-9">
              {hasSelectedRows && (
                <>
                  <span
                    className="text-sm font-medium"
                    data-testid={
                      TestSelectors.pages.AccountsRouteSelectors.bulkActions
                        .selectedCountLabel
                    }
                  >
                    {t('common.dataTable.selectedCountLabel', {
                      count: selectedRowCount
                    })}
                  </span>
                  <BasicMenu
                    label={t('common.labels.actions')}
                    variant="outline"
                    icon={null}
                    iconAfter={<ChevronDownIcon size={16} />}
                    testId={
                      TestSelectors.pages.AccountsRouteSelectors.bulkActions
                        .actionsMenu
                    }
                  >
                    <MenuItem
                      id={
                        TestSelectors.pages.AccountsRouteSelectors.bulkActions
                          .keys.edit
                      }
                      onAction={handleEditSelectedUsers}
                    >
                      {t('common.labels.edit')}
                    </MenuItem>
                    <MenuItem
                      id={
                        TestSelectors.pages.AccountsRouteSelectors.bulkActions
                          .keys.export
                      }
                      onAction={handleExportCSV}
                    >
                      {t('common.labels.exportCsv')}
                    </MenuItem>
                    <MenuItem
                      id={
                        TestSelectors.pages.AccountsRouteSelectors.bulkActions
                          .keys.delete
                      }
                      onAction={handleDeleteSelectedUsers}
                    >
                      {t('common.labels.delete')}
                    </MenuItem>
                  </BasicMenu>
                </>
              )}
              {showAddUser && (
                <Link
                  testIdKey={
                    TestSelectors.pages.AccountsRouteSelectors.addUserButton
                  }
                  variant="outline"
                  subVariant="primary"
                  href="/config/accounts/add"
                  iconBefore={<PlusIcon size={16} />}
                  isDisabled={query.isLoading}
                >
                  {t('routes.config.accounts.addUser')}
                </Link>
              )}
            </div>
          </div>
          <div
            className="flex-1 screen:overflow-auto"
            data-testid={
              TestSelectors.pages.AccountsRouteSelectors.dataTable.container
            }
          >
            <FancyDataTable<AccountsRowData>
              testIdKey={
                TestSelectors.pages.AccountsRouteSelectors.dataTable.container
              }
              loading={query.isLoading}
              ref={gridRef}
              rowData={filteredRowData}
              columnDefs={colDefs}
              store={accountsStore}
              onRowSelected={handleRowSelected}
              onPaginationChanged={handlePaginationChanged}
              onFilterChanged={handleFilterChanged}
              onSortChanged={() => resetEnsureEmailsVisible()}
              onGridReady={(event: GridReadyEvent) => {
                // Initial selection count
                if (gridRef.current?.api) {
                  const selectedNodes = gridRef.current.api.getSelectedNodes()
                  setSelectedRowCount(selectedNodes.length)
                }
              }}
              onColumnVisible={(event: ColumnVisibleEvent) => {
                //console.log( `Column ${event.column?.getColId()} visibility changed to ${event.visible}` )
                const columnId = event.column?.getColId()

                if (
                  ALLOW_FILTER_OF_HIDDEN_COLUMNS ||
                  event.visible === true ||
                  !columnId
                )
                  return
                // When the column is hidden, uncheck the corresponding filter
                // (instead of clearing it) so it remains available in the filter dropdown
                // Note: We don't update visibleFilters here as that's for user-controlled visibility
                // The *FilterAllowed variables already check column visibility via the reactive store
                switch (columnId) {
                  case 'authType':
                    clearAuthTypeFilter()
                    updateVisibleFilter('authType', false)
                    break
                  case 'status':
                    clearStatusFilter()
                    updateVisibleFilter('status', false)
                    break
                  case 'role':
                    clearRoleFilter()
                    updateVisibleFilter('role', false)
                    break
                  case 'lastSignIn':
                    clearLastSignInFilter()
                    updateVisibleFilter('lastSignIn', false)
                    break
                  case 'email':
                    clearEmailFilter()
                    // Email filter visibility is always controlled separately
                    break
                  default:
                    break
                }
              }}
              pagerLabels={{
                item: 'common.labels.account',
                items: 'common.labels.accounts'
              }}
            />
          </div>
        </div>

        {/* User Modal */}
        {isUserModalOpen && (
          <UserModal
            editUser={editUser}
            existingEmails={userAccountsRef.current.map(user => user.email)}
            bulkEditUsers={bulkEditUsers}
            isOpen={isUserModalOpen}
            onClose={closeUserModal}
            onUpsertUser={handleUpsertUser}
            onRemoveUserFromBulkEdit={handleRemoveUserFromBulkEdit}
            onBulkEditUsers={handleBulkEditUsers}
            isLoading={isUserModalLoading}
          />
        )}
      </PageContent>
    </Page>
  )
})
