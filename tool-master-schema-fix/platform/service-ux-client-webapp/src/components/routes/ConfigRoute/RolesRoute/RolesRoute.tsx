import { useMatches, useNavigate } from '@tanstack/react-router'
import type {
  BodyScrollEvent,
  CellFocusedEvent,
  ColDef,
  FirstDataRenderedEvent,
  GetDetailRowDataParams,
  GridApi,
  GridReadyEvent,
  IRowNode,
  ITooltipParams,
  RowGroupOpenedEvent,
  SelectionChangedEvent,
  ValueGetterParams
} from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import { observer } from 'mobx-react-lite'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  createAgGridTheme,
  FilterAwareNoRowsOverlay,
  LoadingSpinner,
  Tooltip,
  TooltipTrigger,
  useDarkMode
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageHeader from '@/src/components/ui/PageHeader'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { UserRoleEntity } from '@/src/entities/UserRoleEntity'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ensureAgGridRegistered } from '@/src/lib/agGridSetup'
import { useGetUserAccountsQuery } from '@/src/queries/useGetUserAccountsQuery'
import { useGetUserRolesQuery } from '@/src/queries/useGetUserRolesQuery'
import { usePostBulkEditUsersMutation } from '@/src/queries/usePostBulkEditUsersMutation'
import { usePostRoleUsersMutation } from '@/src/queries/usePostRoleUsersMutation'
import { MONOSPACE_COLUMN_PROPS } from '@/src/utils/agGridCellTextMode'
import { AssignRoleDialog } from './AssignRoleDialog'

// Module scope so the enterprise modules are registered before any grid in
// this chunk can mount.
ensureAgGridRegistered()

/**
 * Filter-aware no-rows overlay for the roles grid. Defined at module level so
 * the component reference stays stable across renders (raw AgGridReact
 * requires a stable React FC ref).
 */
const RolesNoRowsOverlay = (props: {
  // biome-ignore lint/suspicious/noExplicitAny: AG Grid's GridApi uses generics internally
  api?: GridApi<any>
}) => {
  const { t } = useTypedI18n()
  return (
    <FilterAwareNoRowsOverlay
      api={props.api}
      message={t('routes.roles.noRows.title')}
    />
  )
}

interface RoleUserState {
  users: string[]
  bookmark: string | null
  isLoading: boolean
  allDataLoaded: boolean
}

interface RowData {
  role: string
  roleId: string
  description: string
  usersAssigned: number
}

interface DetailRowData {
  users: string
  role?: string
  roleId: string
}

// A more centralized structure to track selected users
interface SelectedUsersState {
  // Map of roleId -> Map of email -> true
  selections: Record<string, Record<string, boolean>>
  // Current active roleId
  activeRoleId: string | null
  // Total count of selected users across all roles
  count: number
}

export default observer(function RolesRoute() {
  const DATA_REFRESH_MS = 1000
  const { t } = useTypedI18n()
  const darkMode = useDarkMode()
  const { userStore } = useStores()
  const { toast } = useToast()
  const navigate = useNavigate()
  const matches = useMatches()
  const request = {}
  const roles = useGetUserRolesQuery(request)
  const userAccountsQuery = useGetUserAccountsQuery({})
  const currentUserEmail = userStore.userEmail.trim().toLowerCase()
  const postRoleUsersMutation = usePostRoleUsersMutation()
  const postBulkEditUsersMutation = usePostBulkEditUsersMutation()
  const gridRef = useRef<AgGridReact>(null)

  // Track the detail grid API for each role
  const detailGridApis = useRef<Record<string, GridApi>>({})

  // Create stable references for selection state that survive component re-renders
  const stableSelections = useRef<Map<string, Set<string>>>(new Map())

  // Add a flag to prevent selection change loops
  const isApplyingStoredSelections = useRef<boolean>(false)

  // Track the currently expanded row ID
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null)

  // Store the currently expanded roleId
  const [expandedRoleId, setExpandedRoleId] = useState<string | null>(null)

  // A single centralized state for selected users
  const [selectedUsers, setSelectedUsers] = useState<SelectedUsersState>({
    selections: {},
    activeRoleId: null,
    count: 0
  })

  // Create a ref to track selections without causing re-renders
  const selectedUsersRef = useRef<SelectedUsersState>({
    selections: {},
    activeRoleId: null,
    count: 0
  })

  // Keep the ref in sync with state synchronously during render
  selectedUsersRef.current = selectedUsers

  // Track role names for UI purposes
  const roleNamesRef = useRef<Record<string, string>>({})

  // Track users data by role
  const [roleUsersState, setRoleUsersState] = useState<
    Record<string, RoleUserState>
  >({})

  const [rowData, setRowData] = useState<RowData[]>([])

  // Dialog state - completely separate from grid selections
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogSelectedUsers, setDialogSelectedUsers] = useState<string[]>([])

  // Add a debounced scrolling flag to prevent multiple fetches
  const [isScrollDebounced, setIsScrollDebounced] = useState<boolean>(false)

  // Track when data is being refreshed
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)

  // Track container dimensions
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerHeight, setContainerHeight] = useState(0)
  const [masterRowCount, setMasterRowCount] = useState(0)

  // Handle route-based modal opening for assign role dialog
  useEffect(() => {
    const assignMatch = matches.find(
      match => match.routeId === '/config/roles/assign'
    )

    if (assignMatch) {
      // Get selected users from the currently expanded role (if any)
      let selectedEmails: string[] = []

      // Check if we have an active role with selections
      if (
        selectedUsers.activeRoleId &&
        selectedUsers.selections[selectedUsers.activeRoleId]
      ) {
        // Extract the email addresses from the selections object
        selectedEmails = Object.keys(
          selectedUsers.selections[selectedUsers.activeRoleId]
        )
      }

      setDialogSelectedUsers(selectedEmails)
      setDialogOpen(true)
    } else if (
      matches.some(match => match.routeId === '/config/roles') &&
      dialogOpen
    ) {
      // Close modal when navigating back to main route via browser navigation
      setDialogOpen(false)
      setTimeout(() => {
        setDialogSelectedUsers([])
      }, 0)
    }
  }, [
    matches,
    dialogOpen,
    selectedUsers.activeRoleId,
    selectedUsers.selections
  ])

  // Monitor container size and update detail grid height
  useEffect(() => {
    if (!containerRef.current) return

    // Create a ResizeObserver to track container size changes
    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const height = entry.contentRect.height
        setContainerHeight(height)
      }
    })

    // Start observing the container
    resizeObserver.observe(containerRef.current)

    // Update master row count when data changes
    setMasterRowCount(rowData.length)

    // Cleanup
    return () => {
      resizeObserver.disconnect()
    }
  }, [rowData, containerRef])

  useEffect(() => {
    if (roles.data) {
      const mappedRoles: RowData[] = roles.data.map(role => ({
        role: role.name,
        roleId: role.id,
        description: role.description,
        usersAssigned: role.usersAssigned
      }))
      setRowData(mappedRoles)

      // Update the role names reference
      roles.data.forEach(role => {
        roleNamesRef.current[role.id] = role.name
      })
    }
  }, [roles.data])

  // Fetch role users with optional pagination bookmark
  const fetchRoleUsers = useCallback(
    async (roleId: string, bookmark?: string) => {
      // Skip if we're already loading or have loaded all data
      if (
        roleUsersState[roleId]?.isLoading ||
        (roleUsersState[roleId]?.allDataLoaded && bookmark)
      ) {
        return null
      }

      // Update loading state
      setRoleUsersState(prev => ({
        ...prev,
        [roleId]: {
          ...(prev[roleId] || {
            users: [],
            bookmark: null,
            allDataLoaded: false
          }),
          isLoading: true
        }
      }))

      try {
        const response = await postRoleUsersMutation.mutateAsync({
          roleId: UserRoleEntity.ensureUserRole(roleId),
          bookmark
        })

        // Check if we got an empty response
        const isEmpty = !response.users || response.users.length === 0

        // Update state with new data
        setRoleUsersState(prev => {
          const prevUsers = prev[roleId]?.users || []

          // Empty response means all data is loaded, regardless of bookmark
          const allDataLoaded = isEmpty || !response.bookmark

          return {
            ...prev,
            [roleId]: {
              users:
                bookmark && !isEmpty
                  ? [...prevUsers, ...response.users]
                  : response.users || [],
              bookmark: isEmpty ? null : response.bookmark || null,
              isLoading: false,
              allDataLoaded
            }
          }
        })

        return response
      } catch (error) {
        console.error(`Error fetching users for role ${roleId}:`, error)
        // Update error state and mark as all data loaded to prevent retries
        setRoleUsersState(prev => ({
          ...prev,
          [roleId]: {
            ...(prev[roleId] || {
              users: [],
              bookmark: null
            }),
            isLoading: false,
            allDataLoaded: true // Prevent further fetches on error
          }
        }))
        return null
      }
    },
    [postRoleUsersMutation, roleUsersState]
  )

  // Called when a detail grid needs data
  const getDetailRowData = useCallback(
    async (params: GetDetailRowDataParams) => {
      const roleId = params.data?.roleId

      if (!roleId) {
        console.error('No roleId provided for detail row')
        params.successCallback([])
        return
      }

      try {
        // Fetch initial data if we don't have it yet
        const currentRoleState = roleUsersState[roleId]
        if (!currentRoleState) {
          // First time fetching for this role
          const response = await fetchRoleUsers(roleId)

          // If the response shows an empty role (no users), don't set up scroll events
          if (!response?.users?.length) {
            params.successCallback([])
            return
          }
        } else if (
          currentRoleState.allDataLoaded &&
          currentRoleState.users.length === 0
        ) {
          // We already know this role has no users
          params.successCallback([])
          return
        }

        // Get the latest users from state (after fetch completes)
        const users = roleUsersState[roleId]?.users || []

        // Map users to row data
        const detailRows = users.map(user => ({
          users: user,
          role: params.data.role,
          roleId
        }))

        // Tell AG Grid about our data
        params.successCallback(detailRows)

        // Only set up scroll events if there are actually users
        if (users.length > 0) {
          // Increased timeout for detail grid initialization
          setTimeout(() => {
            try {
              const mainApi = gridRef.current?.api
              if (mainApi) {
                const detailGridInfo = mainApi.getDetailGridInfo(params.data)
                if (detailGridInfo?.api) {
                  // Store the detail grid API for later use
                  detailGridApis.current[roleId] = detailGridInfo.api

                  // Add scroll listener to detect when to load more
                  // Use ref to always call the latest scroll handler and avoid stale closures
                  detailGridInfo.api.addEventListener('bodyScroll', event => {
                    handleDetailGridScrollRef.current(event, roleId)
                  })

                  // Apply any existing selections if we have them
                  const currentSelections =
                    selectedUsersRef.current.selections[roleId]
                  if (
                    currentSelections &&
                    Object.keys(currentSelections).length > 0
                  ) {
                    applySelectionsToGrid(roleId, detailGridInfo.api)
                  }
                }
              }
            } catch (error) {
              console.error('Could not get detail grid info:', error)
            }
          }, 200) // Increased timeout for more reliable initialization
        }
      } catch (error) {
        console.error('Error getting detail row data:', error)
        params.successCallback([])
      }
    },
    [fetchRoleUsers, roleUsersState]
  )

  // Apply saved selections to a grid when it loads
  const applySelectionsToGrid = useCallback(
    (roleId: string, gridApi: GridApi) => {
      // Get the selection data from our centralized state using ref
      const selectionData = selectedUsersRef.current.selections[roleId] || {}
      const emailsToSelect = Object.keys(selectionData)

      if (emailsToSelect.length === 0) {
        return
      }

      // Wait longer to ensure the grid is fully rendered and initialized
      setTimeout(() => {
        try {
          // Apply selections silently (suppressing events)
          let selectionCount = 0
          gridApi.forEachNode(node => {
            const email = node.data?.users
            if (email && emailsToSelect.includes(email)) {
              // Fix the type issue by using only the boolean parameter
              node.setSelected(true)
              selectionCount++
            }
          })

          // Force a refresh of the grid's UI to ensure selection state is displayed correctly
          gridApi.refreshCells({ force: true, suppressFlash: true })
        } catch (error) {
          console.error('Error applying selections to grid:', error)
        }
      }, 250) // Slightly longer delay to ensure grid is fully ready
    },
    []
  )

  // Handle scroll events in the detail grid
  const handleDetailGridScroll = useCallback(
    (event: BodyScrollEvent, roleId: string) => {
      if (!roleId || !event.api || isScrollDebounced) return

      // Immediately exit if we've already loaded all data for this role
      const state = roleUsersState[roleId]
      if (!state?.bookmark || state.isLoading || state.allDataLoaded) {
        return
      }

      // Set debounce flag to prevent multiple triggers
      setIsScrollDebounced(true)

      // Reset after a delay to ensure it's a real user scroll
      setTimeout(() => {
        try {
          // Double check state again after the timeout
          const currentState = roleUsersState[roleId]
          if (
            !currentState?.bookmark ||
            currentState.isLoading ||
            currentState.allDataLoaded
          ) {
            setIsScrollDebounced(false)
            return
          }

          // Check if we're near the bottom using AG Grid's API
          const api = event.api
          const scrollPosition = api.getVerticalPixelRange()
          const scrollTop = scrollPosition.top
          const scrollHeight = scrollPosition.bottom

          // Get viewport height from grid element
          // Note: Accessing internal grid structure - this may break with AG Grid updates
          // Kept assertion: eGridDiv is an undocumented AG Grid internal that
          // does not exist on the public GridApi type; the optional property in
          // the asserted intersection plus the undefined-check below keep the
          // access safe if AG Grid drops it.
          const gridElement = api.getGridOption('domLayout')
            ? (api as GridApi & { eGridDiv?: HTMLElement }).eGridDiv
            : undefined

          if (!gridElement) {
            setIsScrollDebounced(false)
            return
          }

          const viewportHeight = gridElement.clientHeight

          // Calculate how close to the bottom we are
          const distanceFromBottom = scrollHeight - (scrollTop + viewportHeight)
          const scrolledToBottom = distanceFromBottom < 150 // Load more when within 150px of bottom

          // If we're near the bottom, fetch more data
          if (scrolledToBottom) {
            fetchRoleUsers(roleId, currentState.bookmark)
              .then(response => {
                // No response or empty users array means we're done
                if (!response?.users?.length) {
                  setRoleUsersState(prev => ({
                    ...prev,
                    [roleId]: {
                      ...prev[roleId],
                      allDataLoaded: true
                    }
                  }))
                  setIsScrollDebounced(false)
                  return
                }

                // Get only the new users
                const newUsersStartIndex = currentState.users.length
                const allUsers = roleUsersState[roleId]?.users || []
                const newUsers = allUsers.slice(newUsersStartIndex)

                // Add new rows to the detail grid
                if (newUsers.length > 0 && detailGridApis.current[roleId]) {
                  const newRowData = newUsers.map(user => ({
                    users: user,
                    roleId
                  }))

                  // Add the new rows to the grid
                  detailGridApis.current[roleId].applyTransaction({
                    add: newRowData
                  })
                }

                setIsScrollDebounced(false)
              })
              .catch(error => {
                console.error('Error fetching users:', error)
                setRoleUsersState(prev => ({
                  ...prev,
                  [roleId]: {
                    ...prev[roleId],
                    allDataLoaded: true
                  }
                }))
                setIsScrollDebounced(false)
              })
          } else {
            setIsScrollDebounced(false)
          }
        } catch (error) {
          console.error('Error handling scroll:', error)
          setIsScrollDebounced(false)
        }
      }, 300) // Debounce scrolling for 300ms
    },
    [fetchRoleUsers, roleUsersState, isScrollDebounced]
  )

  // Create a stable ref for the scroll handler to avoid stale closures in event listeners
  const handleDetailGridScrollRef = useRef(handleDetailGridScroll)

  // Keep the ref up to date with the latest scroll handler
  useEffect(() => {
    handleDetailGridScrollRef.current = handleDetailGridScroll
  }, [handleDetailGridScroll])

  const colDefs = useMemo<ColDef<RowData>[]>(
    () => [
      {
        field: 'role',
        cellRenderer: 'agGroupCellRenderer',
        suppressHeaderMenuButton: true, // Disable column menu for this specific column
        menuTabs: [], // Empty array for menu tabs to ensure no menu options
        // Use AG Grid's built-in tooltip functionality
        tooltipValueGetter: (params: ITooltipParams<RowData>) => {
          if (!params.value) return ''
          return t('routes.config.roles.expandTooltip')
        }
      },
      {
        field: 'description',
        flex: 3,
        suppressHeaderMenuButton: true, // Disable column menu for this specific column
        menuTabs: [] // Empty array for menu tabs to ensure no menu options
      },
      {
        field: 'usersAssigned',
        suppressHeaderMenuButton: true, // Disable column menu for this specific column
        menuTabs: [] // Empty array for menu tabs to ensure no menu options
      }
    ],
    [t]
  )

  // Helper function to remove role selections and recalculate count
  const removeRoleSelectionsAndRecount = useCallback((roleId: string) => {
    setSelectedUsers(prev => {
      const newSelections = { ...prev.selections }
      delete newSelections[roleId]

      return {
        selections: newSelections,
        activeRoleId: prev.activeRoleId,
        count: Object.values(newSelections).reduce(
          (sum, roleSelections) => sum + Object.keys(roleSelections).length,
          0
        )
      }
    })
  }, [])

  // Helper function to update role selections and recalculate count
  const updateRoleSelectionsAndRecount = useCallback(
    (roleId: string, selections: Record<string, boolean>) => {
      setSelectedUsers(prev => {
        const newSelections = { ...prev.selections }

        if (Object.keys(selections).length === 0) {
          // If empty, remove this roleId entirely
          delete newSelections[roleId]
        } else {
          // Otherwise update with new selections
          newSelections[roleId] = selections
        }

        // Calculate the total count across all roles
        const totalCount = Object.values(newSelections).reduce(
          (sum, roleSelections) => sum + Object.keys(roleSelections).length,
          0
        )

        return {
          selections: newSelections,
          activeRoleId: prev.activeRoleId,
          count: totalCount
        }
      })
    },
    []
  )

  const removeEmailsFromRoleSelection = useCallback(
    (roleId: string, emailsToRemove: string[]) => {
      if (emailsToRemove.length === 0) {
        return
      }

      const emailsToRemoveSet = new Set(
        emailsToRemove.map(email => email.toLowerCase())
      )
      const currentSelections =
        selectedUsersRef.current.selections[roleId] || {}
      const nextSelections: Record<string, boolean> = {}

      for (const [email, isSelected] of Object.entries(currentSelections)) {
        if (!emailsToRemoveSet.has(email.toLowerCase())) {
          nextSelections[email] = isSelected
        }
      }

      updateRoleSelectionsAndRecount(roleId, nextSelections)

      const detailGridApi = detailGridApis.current[roleId]
      if (!detailGridApi) {
        return
      }

      isApplyingStoredSelections.current = true

      try {
        detailGridApi.forEachNode((node: IRowNode<DetailRowData>) => {
          const email = node.data?.users

          if (email && emailsToRemoveSet.has(email.toLowerCase())) {
            node.setSelected(false)
          }
        })
      } finally {
        isApplyingStoredSelections.current = false
      }
    },
    [updateRoleSelectionsAndRecount]
  )

  // Selection changed handler - centralized logic for handling selection changes
  const handleSelectionChanged = useCallback(
    (event: SelectionChangedEvent, roleId: string) => {
      // Skip if no API available or if we're currently applying stored selections programmatically
      if (!event.api || isApplyingStoredSelections.current) return

      // Get all selected nodes
      const selectedNodes = event.api.getSelectedNodes()

      // Map them to email -> true
      const selections: Record<string, boolean> = {}
      selectedNodes.forEach(node => {
        const email = node.data?.users
        if (email) {
          selections[email] = true
        }
      })

      // Update selections using the helper
      updateRoleSelectionsAndRecount(roleId, selections)
    },
    [updateRoleSelectionsAndRecount]
  )

  const detailCellRendererParams = useMemo(() => {
    // Calculate available height for the detail grid:
    // Each master row is approximately 40px
    // We need to account for headers and padding
    const MASTER_ROW_HEIGHT = 40
    const HEADER_HEIGHT = 40
    const PADDING = 10 // Reduced from 20px to 10px

    // Calculate the total height of the master table (all rows)
    const masterTableHeight = masterRowCount * MASTER_ROW_HEIGHT + HEADER_HEIGHT

    // Calculate the max available height for detail grid
    // Reduced overhead from 60px to 30px to allow more height for the detail grid
    const availableHeight = Math.max(
      containerHeight - masterTableHeight - PADDING - 30,
      200
    )

    return {
      detailGridOptions: {
        // Use AG Grid v33 approach for detail grid sizing
        domLayout: 'normal',
        // No height constraint - will show all rows
        suppressScrollOnNewData: true,
        autoSizeStrategy: {
          type: 'fitGridHeight'
        },

        containerStyle: {
          width: '100%',
          margin: '0',
          padding: '0',
          maxHeight: `${availableHeight}px`,
          overflow: 'auto'
        },

        // Disable animations for better performance
        animateRows: false,

        // Disable pagination - we want to see all rows
        pagination: false,

        columnDefs: [
          // Removed the explicit checkbox column as it's now handled by rowSelection
          {
            field: 'users',
            headerName: t('routes.config.roles.users'),
            flex: 1,
            valueGetter: (params: ValueGetterParams<DetailRowData>) => {
              return params.data?.users || ''
            },
            ...MONOSPACE_COLUMN_PROPS,
            suppressHeaderMenuButton: true,
            menuTabs: [], // Empty array for menu tabs to ensure no menu options
            sort: 'asc' // Set default sort to ascending for this column
          }
        ],

        // Set initial sort state correctly for AG Grid v33
        initialState: {
          sorting: {
            sortModel: [
              {
                colId: 'users',
                sort: 'asc'
              }
            ]
          }
        },

        defaultColDef: {
          flex: 1,
          sortable: true,
          suppressHeaderMenuButton: true,
          headerComponentParams: {
            menuIcon: 'none'
          },
          unSortIcon: true // Added to match the AccountsRoute configuration
        },

        // Comprehensive row selection configuration for detail grid only
        rowSelection: {
          mode: 'multiRow',
          checkboxes: true,
          headerCheckbox: true,
          selectAll: 'all',
          enableClickSelection: true,
          enableSelectionWithoutKeys: true
        },

        isRowSelectable: (node: IRowNode<DetailRowData>) => {
          const email = node.data?.users

          if (!email || !currentUserEmail) {
            return true
          }

          return email.toLowerCase() !== currentUserEmail
        },

        // Key event handler for selection changes
        onSelectionChanged: (event: SelectionChangedEvent) => {
          // Get the roleId from the first selected row's data
          const roleId = expandedRoleId

          if (roleId) {
            handleSelectionChanged(event, roleId)
          }
        },

        // Critical: pre-select rows based on our stored state BEFORE the grid becomes visible
        onFirstDataRendered: (
          params: FirstDataRenderedEvent<DetailRowData>
        ) => {
          // Skip if this grid has no data
          if (!params.api) return

          // Get the roleId from the parent detail grid info
          const roleId = expandedRoleId
          if (!roleId) return

          // Using our centralized state to set initial selections (via ref to avoid re-renders)
          const selections = selectedUsersRef.current.selections[roleId] || {}
          const emailsToSelect = Object.keys(selections)

          if (emailsToSelect.length > 0) {
            // Set flag to prevent selection change events from firing
            isApplyingStoredSelections.current = true

            try {
              // Apply selections immediately when grid is ready
              let count = 0
              params.api.forEachNode((node: IRowNode<DetailRowData>) => {
                if (
                  node.data?.users &&
                  emailsToSelect.includes(node.data.users)
                ) {
                  node.setSelected(true)
                  count++
                }
              })

              // Force refresh cells to ensure selection state is properly displayed
              params.api.refreshCells({ force: true })
            } finally {
              // Always reset the flag when done, even if there's an error
              setTimeout(() => {
                isApplyingStoredSelections.current = false
              }, 0)
            }
          }
        },

        // Disable features that may cause issues
        suppressMovableColumns: true,
        suppressContextMenu: true,
        suppressMenuHide: true
      },
      getDetailRowData
    }
  }, [
    getDetailRowData,
    t,
    expandedRoleId,
    containerHeight,
    masterRowCount,
    currentUserEmail
  ])

  const defaultColDef = useMemo(
    () => ({
      flex: 1,
      sortable: true,
      unSortIcon: true,
      suppressHeaderMenuButton: true, // Disable column header menu
      headerComponentParams: {
        menuIcon: 'none' // Completely hide the menu icon
      }
    }),
    []
  )

  // Note: Previously used backgroundColor: '#000' (pure black) in dark mode,
  // now uses '#222' (dark gray) for consistency with other tables.
  // Previously used headerBackgroundColor: '#222' in dark mode, now uses '#111'.
  const myTheme = useMemo(() => createAgGridTheme(darkMode), [darkMode])

  // Add useLayoutEffect to apply custom CSS rules to eliminate flickering
  useEffect(() => {
    // Create a style element to add direct styles
    const styleEl = document.createElement('style')
    styleEl.textContent = `
      /* Override detail table padding */
      .ag-details-row {
        padding: 0 !important;
      }
    `
    document.head.appendChild(styleEl)

    // Clean up the style element when component unmounts
    return () => {
      document.head.removeChild(styleEl)
    }
  }, [])

  if (roles.error) {
    throw new Error(`Error fetching user roles. ${roles.error}`)
  }

  const handleGridReady = (params: GridReadyEvent) => {
    // Nothing specific needed here now
  }

  const handleCellFocused = (params: CellFocusedEvent<RowData>) => {
    // If the cell has a focusable element, focus on it
    // otherwise it will not be possible to access controls in a cell using a keyboard
    if (!params.column) return
    if (typeof params.column === 'string') return
    const focusable = document.activeElement?.querySelector<HTMLElement>(
      'button, [tabindex], [contenteditable], a, input, select, textarea'
    )
    if (focusable) {
      //remove 'ag-cell-focus' class from document.activeElement
      document.activeElement?.classList.remove('ag-cell-focus')
      focusable.focus()
    }
  }

  // Open the assign role dialog - with any selected users from the grid
  const handleOpenAssignRoleDialog = () => {
    // Navigate to assign route - the useEffect will handle setting selected users
    navigate({
      to: '/config/roles/assign',
      replace: false
    })
  }

  // Close the assign role dialog
  const handleCloseAssignRoleDialog = () => {
    setDialogOpen(false)

    // Navigate back to main route
    navigate({
      to: '/config/roles',
      replace: false
    })

    setTimeout(() => {
      setDialogSelectedUsers([])
    }, 0)
  }

  // Handle assigning roles to users
  const handleAssignRole = (roleId: string, users: string[]) => {
    if (!roleId || users.length === 0) return

    // Use the entity method to ensure valid role enum value
    const validatedRoleId = UserRoleEntity.ensureUserRole(roleId)

    setIsRefreshing(true)
    const isMany = users.length > 1

    // Use the bulk edit mutation to add the role to all selected users at once
    postBulkEditUsersMutation.mutate(
      {
        emails: users,
        properties: {
          // Set the roles property to add this specific role
          roles: [validatedRoleId]
        }
      },
      {
        onSuccess: () => {
          handleCloseAssignRoleDialog()

          // Save the current expanded row state before refreshing data
          const currentExpandedRowId = expandedRowId
          const currentExpandedRoleId = expandedRoleId

          // Add timeout to give backend time to process changes
          setTimeout(() => {
            // Explicitly refetch role data
            roles.refetch().then(() => {
              // After data is refreshed, restore expanded state if needed
              if (currentExpandedRowId && gridRef.current?.api) {
                setTimeout(() => {
                  // Find and re-expand the row that was previously expanded
                  gridRef.current?.api?.forEachNode(
                    (node: IRowNode<RowData>) => {
                      if (node.data?.roleId === currentExpandedRoleId) {
                        node.setExpanded(true)
                      }
                    }
                  )
                }, 100) // Small delay to ensure grid has updated after data refresh
              }
            })

            // Explicitly refetch role users data for this role if it's expanded
            if (currentExpandedRoleId === roleId) {
              fetchRoleUsers(roleId)
            }

            setIsRefreshing(false)
          }, DATA_REFRESH_MS)

          // Display success toast
          toast({
            title: t('routes.config.roles.assign.success.title', {
              context: isMany
                ? t('routes.config.roles.assign.success.users')
                : t('routes.config.roles.assign.success.user')
            }),
            description: t('routes.config.roles.assign.success.description', {
              context: isMany
                ? t('routes.config.roles.assign.success.contextMany')
                : `${users[0]} ${t('routes.config.roles.assign.success.contextOne')}`
            }),
            variant: 'success'
          })
        },
        onError: error => {
          console.error('Error assigning users to role:', error)
          setIsRefreshing(false)

          // Display error toast
          toast({
            title: t('routes.config.roles.assign.failure.title', {
              context: isMany
                ? t('routes.config.roles.assign.failure.users')
                : t('routes.config.roles.assign.failure.user')
            }),
            description: t('routes.config.roles.assign.failure.description', {
              context: isMany
                ? t('routes.config.roles.assign.failure.context')
                : users[0]
            }),
            variant: 'destructive'
          })
        }
      }
    )
  }

  // Confirm dialog for removing users
  const confirmRemoveUsers = useCallback(
    async ({
      emails,
      roleName,
      roleId
    }: {
      emails: string[]
      roleName: string
      roleId: string
    }) => {
      const pluralize = emails.length === 1 ? '' : 's'

      // Show the confirmation dialog with TypedTrans to properly format the email
      // Only format the email in bold when it's a single user
      const confirmed = await userStore.ui.showConfirm(
        <TypedTrans
          i18nKey="routes.config.roles.removeUsers.description"
          values={{
            context: pluralize ? 'the selected users' : `<b>${emails[0]}</b>`,
            role: roleName
          }}
        />,
        {
          title: t('routes.config.roles.removeUsers.title', { pluralize }),
          confirmLabel: t('routes.config.roles.removeUsers.confirmLabel', {
            pluralize
          }),
          cancelLabel: t('common.labels.cancel')
        }
      )

      if (!confirmed) {
        return
      }

      setIsRefreshing(true)

      try {
        // Use the bulk edit mutation to efficiently remove the role from all selected users at once
        await postBulkEditUsersMutation.mutateAsync({
          emails,
          properties: {
            // Set roles to an empty array to remove the specific role
            // This is a temporary solution until there is middleware support to handle removing roles from users
            roles: []
          }
        })

        // Clear selections for this role using the helper
        removeRoleSelectionsAndRecount(roleId)

        // If we have a detail grid API for this role, also clear the grid selections
        if (detailGridApis.current[roleId]) {
          detailGridApis.current[roleId].deselectAll()
        }

        // Use a timeout to ensure the backend has time to process the changes
        setTimeout(async () => {
          try {
            // Explicitly refresh the roles data
            await roles.refetch()

            // Explicitly refetch role users data for this role if it's expanded
            if (expandedRoleId === roleId) {
              await fetchRoleUsers(roleId)
            }
          } finally {
            // Reset isRefreshing to false after refresh is complete
            setIsRefreshing(false)
          }
        }, DATA_REFRESH_MS)

        // Show success toast
        toast({
          title: t('routes.config.roles.removeUsers.success.title', {
            pluralize: emails.length > 1 ? 's' : ''
          }),
          description: t(
            'routes.config.roles.removeUsers.success.description',
            {
              context: pluralize
                ? t('routes.config.roles.removeUsers.success.contextMultiple')
                : `${emails[0]} ${t('routes.config.roles.removeUsers.success.contextSingle')}`
            }
          ),
          variant: 'success'
        })
      } catch (error) {
        userStore.logger.error('Error removing users from role:', error)

        // Show error toast
        toast({
          title: t('routes.config.roles.removeUsers.failure.title', {
            pluralize: emails.length > 1 ? 's' : ''
          }),
          description: t(
            'routes.config.roles.removeUsers.failure.description',
            {
              context: pluralize
                ? t('routes.config.roles.removeUsers.failure.context')
                : emails[0]
            }
          ),
          variant: 'destructive'
        })
      }
    },
    [
      t,
      userStore,
      postBulkEditUsersMutation,
      roles,
      toast,
      expandedRoleId,
      fetchRoleUsers,
      removeRoleSelectionsAndRecount
    ]
  )

  // Handle removing users from roles (based on centralized selection state)
  const handleRemoveUsers = useCallback(() => {
    const activeRoleId = selectedUsers.activeRoleId

    // If no active role, try to find one with selections
    const roleId = activeRoleId || Object.keys(selectedUsers.selections)[0]

    if (!roleId || !selectedUsers.selections[roleId]) {
      return
    }

    // Get the selected emails for this role
    const emails = Object.keys(selectedUsers.selections[roleId])

    if (emails.length === 0) {
      return
    }

    const blockedEmails = currentUserEmail
      ? emails.filter(email => email.toLowerCase() === currentUserEmail)
      : []

    if (blockedEmails.length > 0) {
      removeEmailsFromRoleSelection(roleId, blockedEmails)

      toast({
        title: t('routes.config.roles.removeUsers.currentUserGuard.title'),
        description: t(
          'routes.config.roles.removeUsers.currentUserGuard.description'
        ),
        variant: 'destructive'
      })

      return
    }

    // Get the role name
    const roleName = roleNamesRef.current[roleId] || 'Role'

    // Call confirm remove with the selected emails
    confirmRemoveUsers({
      emails,
      roleName,
      roleId
    })
  }, [
    confirmRemoveUsers,
    currentUserEmail,
    removeEmailsFromRoleSelection,
    selectedUsers,
    t,
    toast
  ])

  // Control which rows can be master rows (have details)
  const isRowMaster = useCallback((dataItem: RowData) => {
    // All rows with a roleId can be master rows
    return !!dataItem?.roleId
  }, [])

  // Handle row group open/close events - simplified
  const handleRowGroupOpened = useCallback(
    (event: RowGroupOpenedEvent) => {
      const { node } = event

      try {
        // For expanding rows
        if (node.expanded) {
          const roleId = node.data?.roleId

          if (!roleId) return

          // If we're expanding a different row than the currently expanded one,
          // clear all selections for the previously expanded role
          if (expandedRoleId && expandedRoleId !== roleId) {
            // Clear all selections for the previously expanded role using the helper
            removeRoleSelectionsAndRecount(expandedRoleId)
          }

          // Close any previously expanded row
          if (
            expandedRowId &&
            expandedRowId !== node.id &&
            gridRef.current?.api
          ) {
            gridRef.current.api.forEachNode((rowNode: IRowNode<RowData>) => {
              if (rowNode.id === expandedRowId && rowNode.expanded) {
                rowNode.setExpanded(false)
              }
            })
          }

          // Update expanded state
          setExpandedRowId(node.id || null)
          setExpandedRoleId(roleId)

          // Set this role as active in the selection state
          setSelectedUsers(prev => ({
            ...prev,
            activeRoleId: roleId
          }))

          // Store role name
          if (node.data?.role) {
            roleNamesRef.current[roleId] = node.data.role
          }

          // Fetch data for this role if needed and ensure we queue up selection restoration
          fetchRoleUsers(roleId)
        }
        // For collapsing rows
        else if (expandedRowId === node.id) {
          const roleId = expandedRoleId

          // Completely clear all selections for this role in state using the helper
          if (roleId) {
            removeRoleSelectionsAndRecount(roleId)
          }

          // If we have a detail grid API for this role, deselect all rows visually
          if (roleId && detailGridApis.current[roleId]) {
            try {
              // First attempt to use the API to deselect all rows
              detailGridApis.current[roleId].deselectAll()

              // As a backup, directly manipulate the DOM to ensure checkboxes are unchecked
              // This is necessary because the grid is about to be destroyed and the API may not fully work
              const detailGridDivs = document.querySelectorAll(
                '.ag-details-row .ag-row'
              )
              detailGridDivs.forEach(gridRow => {
                // Find all checkboxes in the row and uncheck them
                const checkboxes =
                  gridRow.querySelectorAll('.ag-checkbox-input')
                checkboxes.forEach((checkbox: Element) => {
                  if (checkbox instanceof HTMLInputElement) {
                    checkbox.checked = false
                  }
                })

                // Also remove the selected class from rows
                gridRow.classList.remove('ag-row-selected')
              })

              // Also uncheck the header checkbox
              const headerCheckbox = document.querySelector<HTMLInputElement>(
                '.ag-details-row .ag-header-row .ag-checkbox-input'
              )
              if (headerCheckbox) {
                headerCheckbox.checked = false
              }
            } catch (error) {
              console.error('Error deselecting rows on collapse:', error)
            }
          }

          // Clear expanded state
          setExpandedRowId(null)
          setExpandedRoleId(null)

          // Clear active role ID
          setSelectedUsers(prev => ({
            ...prev,
            activeRoleId: null
          }))
        }
      } catch (error) {
        console.error('Error handling row group opening/closing:', error)
      }
    },
    [
      fetchRoleUsers,
      expandedRowId,
      expandedRoleId,
      removeRoleSelectionsAndRecount
    ]
  )

  return (
    <Page
      breadcrumb={{
        label: t('routes.config.roles.title'),
        navigation: '/config/roles'
      }}
    >
      <PageContent
        className="gap-4"
        testIdKey={TestSelectors.pages.RolesRouteSelectors.container}
      >
        <PageHeader
          title={t('routes.config.roles.title')}
          instructions={t('routes.config.roles.description')}
          testIdKey={TestSelectors.pages.RolesRouteSelectors.pageInstructions}
        />
        <div className="flex justify-end items-center gap-4 mb-2 min-h-9">
          {selectedUsers.count > 0 && (
            <>
              <TooltipTrigger>
                <div
                  data-testid={
                    TestSelectors.pages.RolesRouteSelectors.selectedUsersCount
                  }
                  data-testid-key="count"
                >
                  {t('routes.config.roles.removeUsers.selectedUsersCount', {
                    count: selectedUsers.count
                  })}
                </div>
                <Tooltip>
                  {t(
                    'routes.config.roles.removeUsers.selectedUsersCountTooltip'
                  )}
                </Tooltip>
              </TooltipTrigger>
              <TooltipTrigger>
                <Button
                  iconBefore={<StandardIcon type="delete" />}
                  variant="destructive"
                  onClick={handleRemoveUsers}
                  aria-label={t('routes.config.roles.removeUsers.triggerLabel')}
                  testIdKey={
                    TestSelectors.pages.RolesRouteSelectors.removeUsersButton
                  }
                >
                  {t('routes.config.roles.removeUsers.triggerLabel')}
                </Button>
                <Tooltip>
                  {t('routes.config.roles.removeUsers.triggerTooltip')}
                </Tooltip>
              </TooltipTrigger>
            </>
          )}
          <TooltipTrigger>
            <Button
              variant="outline"
              subVariant="primary"
              onClick={handleOpenAssignRoleDialog}
              testIdKey={
                TestSelectors.pages.RolesRouteSelectors.assignRoleButton
              }
            >
              {t('routes.config.roles.assignRole')}
            </Button>
            <Tooltip>{t('routes.config.roles.assignRoleTooltip')}</Tooltip>
          </TooltipTrigger>
        </div>

        <div
          className="flex-1 screen:overflow-auto relative"
          ref={containerRef}
        >
          {isRefreshing && <LoadingSpinner block="parent" />}
          {!roles.error && (
            <div
              data-testid={TestSelectors.pages.RolesRouteSelectors.rolesGrid}
              data-testid-key="grid"
            >
              <AgGridReact
                ref={gridRef}
                theme={myTheme}
                rowData={rowData}
                columnDefs={colDefs}
                defaultColDef={defaultColDef}
                noRowsOverlayComponent={RolesNoRowsOverlay}
                domLayout="autoHeight"
                masterDetail={true}
                detailCellRendererParams={detailCellRendererParams}
                onGridReady={handleGridReady}
                onCellFocused={handleCellFocused}
                onRowGroupOpened={handleRowGroupOpened}
                isRowMaster={isRowMaster}
                suppressContextMenu={true}
                suppressMenuHide={true}
                // Configure dynamic detail row height
                detailRowAutoHeight={true}
                // Enable row click to expand the detail grid
                groupDefaultExpanded={0}
                groupDisplayType="groupRows"
                rowClassRules={{
                  'cursor-pointer': () => true // Make all rows display pointer cursor
                }}
                // This is the key property for expanding on row click
                onRowClicked={event => {
                  // Toggle the expanded state when a row is clicked
                  const node = event.node
                  if (node) {
                    node.setExpanded(!node.expanded)
                  }
                }}
              />
            </div>
          )}
        </div>

        {/* Assign Role to Users Dialog */}
        <AssignRoleDialog
          isOpen={dialogOpen}
          onClose={handleCloseAssignRoleDialog}
          initialSelectedUsers={dialogSelectedUsers}
          onAssign={(roleId, users) => handleAssignRole(roleId, users)}
          userAccountsData={userAccountsQuery.data || []}
          isLoading={postBulkEditUsersMutation.isPending}
        />
      </PageContent>
    </Page>
  )
})
