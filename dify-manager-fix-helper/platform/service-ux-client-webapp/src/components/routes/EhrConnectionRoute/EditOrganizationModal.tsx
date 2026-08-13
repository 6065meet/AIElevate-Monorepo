import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangleIcon, PlugIcon } from 'lucide-react'
import { DateTime } from 'luxon'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Nullish } from '@/library-common-resources/types/helpers'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import {
  isDomain,
  isIPv4,
  isIPv6
} from '@/library-common-resources/utils/guards/patterns'
import { stringUtils } from '@/library-common-resources/utils/strings'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import {
  BasicPicker,
  BasicSelect,
  Button,
  Dialog,
  ListBoxItem,
  LoadingAnimation,
  TextField,
  useDarkMode
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/src/components/ui/accordion'
import ContactSupportLink from '@/src/components/ui/ContactSupportLink'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetEhrConnectionQuery } from '@/src/queries/useGetEhrConnectionQuery'
import { useGetOrganizationTestConnectionQuery } from '@/src/queries/useGetOrganizationTestConnectionQuery'
import { useGetUserAccountsQuery } from '@/src/queries/useGetUserAccountsQuery'
import { usePostOrganizationCreateMutation } from '@/src/queries/usePostOrganizationCreateMutation'
import { usePostTestConnectionMutation } from '@/src/queries/usePostTestConnectionMutation'
import { usePostUserUpsertMutation } from '@/src/queries/usePostUserUpsertMutation'
import { usePutOrganizationConnectionMutation } from '@/src/queries/usePutOrganizationConnectionMutation'
import { usePutOrganizationUpdateMutation } from '@/src/queries/usePutOrganizationUpdateMutation'
import {
  type EhrConnectionRowData,
  EhrConnectionStore
} from '@/src/stores/EhrConnectionStore'
import readOnlyStyles from './EditOrganizationModal.module.css'
import OrganizationSteps from './OrganizationSteps'

export interface SubmitOrganizationData {
  id: string
  connectionId?: string
  name: string
  description: string
  transferFrequency: ConnectionDomain.ConnectionFrequency
  startTime: string
  adminIds: string[]
  ehrVendor: string
  updatedAt: string
}

interface EditOrganizationModalProps {
  isOpen: boolean
  isEdit: boolean
  isTest: boolean
  selectedOrganization?: EhrConnectionRowData | null
  ehrVendors: EHRVendorDomain.EHRVendorsListGetResponse
  onClose: () => void
  onSubmit: (orgData: OrganizationDomain.OrganizationUpdateResponse) => void
  isLoading?: boolean
}

// StartTimeSelect component for reuse
const StartTimeSelect = observer(
  ({
    selectedKey,
    onSelectionChange,
    isDisabled = false,
    isInvalid = false,
    errorMessage
  }: {
    selectedKey: string
    onSelectionChange?: (value: string | number) => void
    isDisabled?: boolean
    isInvalid?: boolean
    errorMessage?: string
  }) => {
    const { t, i18n } = useTypedI18n()

    // Generate time options at 30-minute intervals using Luxon for formatting
    const generateTimeOptions = () => {
      return EhrConnectionStore.generateTimeOptions(i18n.language)
    }

    const timeOptions = useMemo(() => generateTimeOptions(), [i18n.language])

    return (
      <BasicSelect
        label={t('common.labels.startTime')}
        selectedKey={selectedKey}
        onSelectionChange={value => {
          if (value !== null && onSelectionChange) {
            onSelectionChange(value)
          }
        }}
        placeholder={t(
          'routes.ehrConnection.createOrganization.steps.create.selectStartTime'
        )}
        isRequired={true}
        aria-label={t('common.labels.startTime')}
        isDisabled={isDisabled}
        isInvalid={isInvalid}
        errorMessage={errorMessage}
      >
        {timeOptions.map(option => (
          <ListBoxItem
            key={option.value}
            id={option.value}
            textValue={option.display}
          >
            {option.display}
          </ListBoxItem>
        ))}
      </BasicSelect>
    )
  }
)

// AdminsSelect component for reuse
const AdminsSelect = observer(
  ({
    selectedIds = [],
    onSelectionChange,
    isDisabled = false,
    isInvalid = false,
    errorMessage,
    className
  }: {
    selectedIds?: string[]
    onSelectionChange?: (value: string[]) => void
    isDisabled?: boolean
    isInvalid?: boolean
    errorMessage?: string
    className?: string
  }) => {
    const { t } = useTypedI18n()
    const { error: logError } = useDebugLog()
    const queryClient = useQueryClient()

    // Local state to track newly created admin users that might not be in the backend yet
    const [locallyCreatedAdmins, setLocallyCreatedAdmins] = useState<
      Array<{ id: string; name: string }>
    >([])
    const {
      data: usersFromBackend,
      isError: isUsersError,
      isLoading: isUsersLoading,
      error: userError
    } = useGetUserAccountsQuery({})

    // Log error to console when user fetch fails
    useEffect(() => {
      if (isUsersError) {
        logError('Failed to load admin users', userError)
      }
    }, [isUsersError, userError, logError])

    // Remove any IDs that don't exist in the backend to avoid a mismatch between the selected IDs and available options
    // This handles cases where an admin user was deleted externally, but somehow not removed from the organization
    useEffect(() => {
      if (!usersFromBackend) return
      if (!onSelectionChange) return
      if (selectedIds.length === 0) return
      const backendAdminEmails = usersFromBackend
        .filter(user => user.roles.some(role => role === USER_ROLES.ADMIN))
        .map(user => user.email)

      const validSelectedIds = selectedIds.filter(id => {
        // Keep if exists in backend or in locally created admins
        return (
          backendAdminEmails.includes(id) ||
          locallyCreatedAdmins.some(admin => admin.id === id)
        )
      })

      // Only update if there are invalid IDs to remove
      if (validSelectedIds.length !== selectedIds.length) {
        onSelectionChange(validSelectedIds)
      }
    }, [usersFromBackend, selectedIds, locallyCreatedAdmins, onSelectionChange])

    // Filter users to only include those with admin role and combine with locally created ones
    const adminUsers = useMemo(() => {
      const backendAdmins = usersFromBackend
        ? usersFromBackend
            .filter(user => user.roles.some(role => role === USER_ROLES.ADMIN))
            .map(user => ({
              id: user.email,
              name: user.email
            }))
        : []

      // Combine backend admins with locally created ones, avoiding duplicates
      const allAdmins = [...backendAdmins]

      // Only add locally created admins that aren't already in the backend data
      locallyCreatedAdmins.forEach(localAdmin => {
        if (!backendAdmins.some(admin => admin.id === localAdmin.id)) {
          allAdmins.push(localAdmin)
        }
      })

      return allAdmins
    }, [usersFromBackend, locallyCreatedAdmins])

    // Setup user upsert mutation
    const userUpsertMutation = usePostUserUpsertMutation()
    const { toast } = useToast()

    const handleCreateNewUser = (newUserEmail: string) => {
      if (!newUserEmail || !newUserEmail.trim()) return

      const newAdmin = {
        id: newUserEmail,
        name: newUserEmail
      }

      // Immediately add to local state for optimistic UI update
      setLocallyCreatedAdmins(prev => [...prev, newAdmin])

      // Update adminIds state to include the newly created user
      if (onSelectionChange) {
        const updatedIds = [...selectedIds, newUserEmail]
        onSelectionChange(updatedIds)
      }

      const request = {
        user: {
          email: newUserEmail,
          active: true,
          roles: [USER_ROLES.ADMIN]
        }
      } satisfies UserDomain.UserUpsertRequest

      userUpsertMutation.mutate(request, {
        onSuccess: () => {
          toast({
            title: t(
              'routes.ehrConnection.createOrganization.steps.create.createNewAdmin.success.title'
            ),
            description: (
              <TypedTrans
                i18nKey="routes.ehrConnection.createOrganization.steps.create.createNewAdmin.success.description"
                values={{
                  email: newUserEmail
                }}
              />
            ),
            variant: 'success'
          })

          // Also optimistically update the cache with the new user
          // This helps when components elsewhere might be using the same query
          const existingUsers = queryClient.getQueryData<
            UserDomain.UserAccount[]
          >(['getUsers', {}])

          if (existingUsers && Array.isArray(existingUsers)) {
            // Create a new user object
            const newUser: UserDomain.UserAccount = {
              name: '',
              email: newUserEmail,
              roles: [USER_ROLES.ADMIN],
              active: true
              // authTypes and lastSignIn are optional, so we can omit them
            }

            // Only update the cache if the user doesn't already exist
            if (!existingUsers.some(user => user.email === newUserEmail)) {
              queryClient.setQueryData(
                ['getUsers', {}],
                [...existingUsers, newUser]
              )
            }
          }
        },
        onError: err => {
          // Revert the optimistic update if the API call fails
          setLocallyCreatedAdmins(prev =>
            prev.filter(admin => admin.id !== newUserEmail)
          )

          // Also remove from selection
          if (onSelectionChange) {
            const updatedIds = selectedIds.filter(id => id !== newUserEmail)
            onSelectionChange(updatedIds)
          }

          toast({
            title: t(
              'routes.ehrConnection.createOrganization.steps.create.createNewAdmin.failure.title'
            ),
            description: (
              <TypedTrans
                i18nKey="routes.ehrConnection.createOrganization.steps.create.createNewAdmin.failure.description"
                values={{
                  email: newUserEmail
                }}
              />
            ),
            variant: 'destructive'
          })

          logError('Failed to create admin user:', err)
        }
      })
    }
    const placeholderText = isUsersError
      ? t('common.errors.usersUnavailable')
      : t('routes.ehrConnection.createOrganization.steps.create.selectAdmins')
    return (
      <div className={className}>
        <BasicPicker
          label={t('common.labels.assignAdmins')}
          options={adminUsers}
          optionKey="id"
          optionLabel="name"
          placeholder={placeholderText}
          selectedIds={selectedIds}
          createNewUserLabel={t(
            'routes.ehrConnection.createOrganization.steps.create.createNewAdmin.label'
          )}
          onChange={selectedItems => {
            if (onSelectionChange) {
              onSelectionChange(selectedItems.map(item => item.id))
            }
          }}
          onCreateNewUser={handleCreateNewUser}
          isDisabled={isDisabled || isUsersLoading || isUsersError}
          triggerLabelMode="tags"
          textVariant="text"
          isInvalid={isInvalid}
          errorMessage={errorMessage}
        />
      </div>
    )
  }
)

type StepType = 'create' | 'connect' | 'confirm'

const EditOrganizationModal = observer(function EditOrganizationModal({
  isOpen,
  isEdit,
  isTest,
  selectedOrganization,
  ehrVendors,
  onClose,
  onSubmit,
  isLoading = false
}: EditOrganizationModalProps) {
  const { t, i18n } = useTypedI18n()
  const dark = useDarkMode()
  const { log, error: logError } = useDebugLog()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [currentStep, setCurrentStep] = useState<StepType>('create')

  // Reference to the test connection button
  const testConnectionButtonRef = useRef<HTMLButtonElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  // Organization details
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [transferFrequency, setTransferFrequency] =
    useState<Nullish<ConnectionDomain.ConnectionFrequency>>(null)
  const [startTime, setStartTime] = useState('')
  const [adminIds, setAdminIds] = useState<string[]>([])
  const [ehrVendor, setEhrVendor] = useState('')

  // Connection details
  const [domainOrIp, setDomainOrIp] = useState('')
  const [port, setPort] = useState('')
  const [database, setDatabase] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  // Original fetched connection details for comparison
  const [originalDomainOrIp, setOriginalDomainOrIp] = useState('')
  const [originalPort, setOriginalPort] = useState('')
  const [originalDatabase, setOriginalDatabase] = useState('')
  const [originalUsername, setOriginalUsername] = useState('')
  const [originalPassword, setOriginalPassword] = useState('')

  // Connection test state
  const [connectionTestSuccess, setConnectionTestSuccess] = useState(false)
  const [connectionTestError, setConnectionTestError] = useState(false)
  const [connectionTestErrorTitle, setConnectionTestErrorTitle] = useState('')
  const [connectionTestErrorDescription, setConnectionTestErrorDescription] =
    useState('')
  const [isEditConnection, setIsEditConnection] = useState(false)
  const [isTestingExistingConnection, setIsTestingExistingConnection] =
    useState(false)
  const { organizationFilterStore } = useStores()

  // Setup connection testing mutation
  const connectionMutation = usePostTestConnectionMutation()

  // Setup organization test connection query (for testing by connectionId)
  const testConnectionQuery = useGetOrganizationTestConnectionQuery(
    {
      organizationId: selectedOrganization?.id || '',
      connectionId: selectedOrganization?.connection_id || ''
    },
    {
      enabled: false // Prevent initial network request, only use refetch when needed
    }
  )

  // Setup organization creation mutation
  const organizationCreateMutation = usePostOrganizationCreateMutation()

  // Setup organization update mutation
  const organizationUpdateMutation = usePutOrganizationUpdateMutation()

  // Setup organization connection mutation
  const organizationConnectionMutation = usePutOrganizationConnectionMutation()

  // Get existing organizations for name validation
  const organizationListData = organizationFilterStore.allOrganizations

  // Get existing connection details when testing
  const {
    data: existingConnectionData,
    isLoading: isConnectionLoading,
    isError: isConnectionError,
    error: connectionError
  } = useGetEhrConnectionQuery(
    {
      connectionId: selectedOrganization?.connection_id || ''
    },
    {
      enabled: (isTest || isEdit) && !!selectedOrganization?.connection_id
    }
  )

  useEffect(() => {
    if (isConnectionError) {
      const error = connectionError?.message || String(connectionError)
      setConnectionTestErrorTitle(
        t('routes.ehrConnection.testConnection.failure.title')
      )
      setConnectionTestErrorDescription(error)
      logError('Failed to fetch existing connection details', error)
      toast({
        title: t('routes.ehrConnection.testConnection.failure.title'),
        variant: 'destructive'
      })
    }
  }, [isConnectionError, connectionError])

  // Only fetch connection data when in test mode and we have a connection ID
  const shouldFetchConnection = isTest && !!selectedOrganization?.connection_id

  // Submission error state
  const [isSubmitError, setIsSubmitError] = useState(false)

  // Form validation
  const [nameError, setNameError] = useState(false)
  const [nameErrorMessage, setNameErrorMessage] = useState<string | undefined>(
    undefined
  )

  // Create step validation errors
  const [transferFrequencyError, setTransferFrequencyError] = useState(false)
  const [startTimeError, setStartTimeError] = useState(false)
  const [adminIdsError, setAdminIdsError] = useState(false)
  const [ehrVendorError, setEhrVendorError] = useState(false)

  const [domainValidated, setDomainValidated] = useState(false)
  const [portValidated, setPortValidated] = useState(false)
  const [databaseValidated, setDatabaseValidated] = useState(false)
  const [usernameValidated, setUsernameValidated] = useState(false)
  const [passwordValidated, setPasswordValidated] = useState(false)

  // Domain/IP validation
  const [domainError, setDomainError] = useState<string | undefined>(undefined)
  // Port validation
  const [portError, setPortError] = useState<string | undefined>(undefined)
  // Database validation
  const [databaseError, setDatabaseError] = useState<string | undefined>(
    undefined
  )
  // Username validation
  const [usernameError, setUsernameError] = useState<string | undefined>(
    undefined
  )
  // Password validation
  const [passwordError, setPasswordError] = useState<string | undefined>(
    undefined
  )

  // Reactive helper to check if connection details have changed from original fetched values
  const haveConnectionDetailsChanged = useMemo(() => {
    return (
      domainOrIp !== originalDomainOrIp ||
      port !== originalPort ||
      database !== originalDatabase ||
      username !== originalUsername ||
      password !== originalPassword
    )
  }, [
    domainOrIp,
    originalDomainOrIp,
    port,
    originalPort,
    database,
    originalDatabase,
    username,
    originalUsername,
    password,
    originalPassword
  ])

  // Simplified validation functions - single source of truth
  const validateDomainOrIp = (value: string): boolean => {
    if (!value.trim()) {
      setDomainError(t('common.errors.fieldRequired'))
      return false
    }

    if (isIPv4(value) || isIPv6(value) || isDomain(value)) {
      setDomainError(undefined)
      return true
    }

    setDomainError(t('common.errors.invalidDomainOrIp'))
    return false
  }

  const validatePort = (value: string): boolean => {
    if (!value.trim()) {
      setPortError(t('common.errors.fieldRequired'))
      return false
    }

    if (!/^\d+$/.test(value) || value.length > 5) {
      setPortError(t('common.errors.invalidPort'))
      return false
    }

    const portNumber = Number.parseInt(value, 10)
    if (Number.isNaN(portNumber) || portNumber < 1 || portNumber > 65535) {
      setPortError(t('common.errors.invalidPort'))
      return false
    }

    setPortError(undefined)
    return true
  }

  const validateDatabase = (value: string): boolean => {
    if (!value.trim()) {
      setDatabaseError(t('common.errors.fieldRequired'))
      return false
    }

    if (!/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(value)) {
      setDatabaseError(t('common.errors.invalidDatabase'))
      return false
    }

    setDatabaseError(undefined)
    return true
  }

  const validateUsername = (value: string): boolean => {
    if (!value.trim()) {
      setUsernameError(t('common.errors.fieldRequired'))
      return false
    }

    if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(value)) {
      setUsernameError(t('common.errors.invalidUsername'))
      return false
    }

    setUsernameError(undefined)
    return true
  }

  const validatePassword = (value: string): boolean => {
    if (!value.trim()) {
      setPasswordError(t('common.errors.fieldRequired'))
      return false
    }

    if (value.trim().length < 3) {
      setPasswordError(t('common.errors.invalidPassword'))
      return false
    }

    setPasswordError(undefined)
    return true
  }

  // Reset form when modal is opened
  useEffect(() => {
    if (isOpen) {
      resetForm()

      // Populate edit form with selected organization
      if (isEdit) {
        setName(selectedOrganization?.name || '')
        setDescription(selectedOrganization?.description || '')
        setTransferFrequency(selectedOrganization?.frequency)
        setStartTime(
          EhrConnectionStore.validateAndNormalizeTime(
            selectedOrganization?.frequency_start_time || ''
          )
        )
        setAdminIds(selectedOrganization?.administrators || [])
      }

      // Set vendor for both edit and test modes
      if (isEdit || isTest) {
        const theVendor = selectedOrganization?.ehr_vendor_id
        const invalidVendor =
          theVendor && !ehrVendors.find(v => v.id === theVendor)
        if (invalidVendor) {
          logError(
            `EHR vendor ID "${theVendor}" for organization "${selectedOrganization?.name}" is not valid`,
            { ehrVendors }
          )
          setEhrVendor('')
        } else setEhrVendor(theVendor || '')
      }

      // Handle test connection mode
      if (isTest) {
        setCurrentStep('connect')
      }
    }
  }, [isOpen, isEdit, isTest, selectedOrganization])

  // Populate connection fields when testing and connection data is available
  useEffect(() => {
    if (isTest && existingConnectionData && !isEditConnection) {
      // Populate the connection fields with existing data
      const host = existingConnectionData.config.host || ''
      const portValue = existingConnectionData.config.port?.toString() || ''
      const database = existingConnectionData.config.database || ''
      const user = existingConnectionData.config.user || ''
      const pass = ''

      setDomainOrIp(host)
      setPort(portValue)
      setDatabase(database)
      setUsername(user)
      setPassword(pass)

      // Store original values for comparison
      setOriginalDomainOrIp(host)
      setOriginalPort(portValue)
      setOriginalDatabase(database)
      setOriginalUsername(user)
      setOriginalPassword(pass)

      // Clear validation errors and reset validation state for populated fields
      setDomainValidated(false)
      setPortValidated(false)
      setDatabaseValidated(false)
      setUsernameValidated(false)
      setPasswordValidated(false)
      setDomainError(undefined)
      setPortError(undefined)
      setDatabaseError(undefined)
      setUsernameError(undefined)
      setPasswordError(undefined)

      // Use a longer timeout and validate the actual populated values
      setTimeout(() => {
        // When testing existing connection by ID, we don't need to validate password
        // since we're testing the stored connection, not the form values
        const isDomainValid = validateDomainOrIp(host)
        const isPortValid = validatePort(portValue)
        const isDatabaseValid = validateDatabase(database)
        const isUsernameValid = validateUsername(user)
        // Skip password validation when testing existing connection by ID
        const isPasswordValid = true

        if (
          isDomainValid &&
          isPortValid &&
          isDatabaseValid &&
          isUsernameValid &&
          isPasswordValid
        ) {
          handleTestConnection({
            host,
            port: portValue,
            database,
            user,
            password: pass
          })
        } else {
          // Mark fields as validated so errors show (except password)
          setDomainValidated(true)
          setPortValidated(true)
          setDatabaseValidated(true)
          setUsernameValidated(true)
          // Don't mark password as validated when testing existing connection
          setPasswordValidated(false)
        }
      }, 0)
    }
  }, [isTest, existingConnectionData, isEditConnection])

  // Log connection loading errors
  useEffect(() => {
    if (connectionError) {
      logError('Failed to load existing connection details:', connectionError)
      setConnectionTestError(true)
      const error =
        typeof connectionError === 'object'
          ? (connectionError as {
              response?: {
                status?: number
                statusText?: string
                data?: { error?: string }
              }
              message?: string
            })
          : undefined
      const errorTitle = error?.response?.status
        ? `${t('common.labels.statusCode')}: ${error.response?.status} ${error.response?.statusText}`
        : t('common.labels.errorDetails')
      const errorDescription =
        error?.response?.data?.error ||
        error?.message ||
        t('common.errors.unknown')
      setConnectionTestErrorTitle(errorTitle)
      setConnectionTestErrorDescription(errorDescription)
    }
  }, [connectionError, logError])

  const resetForm = () => {
    setName('')
    setDescription('')
    setTransferFrequency(null)
    setStartTime('')
    setAdminIds([])
    setEhrVendor('')
    setDomainOrIp('')
    setPort('')
    setDatabase('')
    setUsername('')
    setPassword('')
    setConnectionTestSuccess(false)
    setConnectionTestError(false)
    setConnectionTestErrorTitle('')
    setConnectionTestErrorDescription('')
    setNameError(false)
    setNameErrorMessage(undefined)
    setIsEditConnection(false)
    setIsTestingExistingConnection(false)
    // Reset create step validation states
    setTransferFrequencyError(false)
    setStartTimeError(false)
    setAdminIdsError(false)
    setEhrVendorError(false)
    // Reset validation states
    setDomainValidated(false)
    setPortValidated(false)
    setDatabaseValidated(false)
    setUsernameValidated(false)
    setPasswordValidated(false)
    setDomainError(undefined)
    setPortError(undefined)
    setDatabaseError(undefined)
    setUsernameError(undefined)
    setPasswordError(undefined)
    setCurrentStep('create')
  }

  // Validate organization name for uniqueness (case-insensitive)
  const validateOrganizationName = (value: string): boolean => {
    // Check if name is empty
    if (!value.trim()) {
      setNameError(true)
      setNameErrorMessage(t('common.errors.invalidName'))
      return false
    }

    // Check for duplicate organization name (case insensitive)
    if (organizationListData && organizationListData?.length > 0) {
      const normalizedValue = value.trim().toLowerCase()
      const duplicate = organizationListData.find(
        (org: OrganizationDomain.OrganizationSummary) => {
          const orgName = org.name.trim().toLowerCase()
          // If in edit mode, exclude the current organization from the check
          return isEdit
            ? org.id !== selectedOrganization?.id && orgName === normalizedValue
            : orgName === normalizedValue
        }
      )

      if (duplicate) {
        setNameError(true)
        setNameErrorMessage(t('common.errors.duplicateOrganizationName'))
        return false
      }
    }

    // No errors
    setNameError(false)
    setNameErrorMessage(undefined)
    return true
  }

  const handleNextStep = () => {
    if (currentStep === 'create') {
      // Validate all required fields in create step
      let hasErrors = false

      // Validate organization name
      const isNameValid = validateOrganizationName(name)
      if (!isNameValid) hasErrors = true

      // Validate transfer frequency
      if (!transferFrequency) {
        setTransferFrequencyError(true)
        hasErrors = true
      } else {
        setTransferFrequencyError(false)
      }

      // Validate start time
      if (!startTime) {
        setStartTimeError(true)
        hasErrors = true
      } else {
        setStartTimeError(false)
      }

      // Validate admin IDs
      if (!adminIds.length) {
        setAdminIdsError(true)
        hasErrors = true
      } else {
        setAdminIdsError(false)
      }

      // Validate EHR vendor
      if (!ehrVendor) {
        setEhrVendorError(true)
        hasErrors = true
      } else {
        setEhrVendorError(false)
      }

      // If any validation failed, don't proceed
      if (hasErrors) return

      const savedDomainOrIp = existingConnectionData?.config.host || ''
      const savedPort = existingConnectionData?.config.port?.toString() || ''
      const savedDatabase = existingConnectionData?.config.database || ''
      const savedUsername = existingConnectionData?.config.user || ''
      const savedPassword = ''

      // For edit mode, populate connection details if they're empty
      if (
        isEdit &&
        !domainOrIp &&
        !port &&
        !database &&
        !username &&
        !password
      ) {
        setOriginalDomainOrIp(savedDomainOrIp)
        setOriginalPort(savedPort)
        setOriginalDatabase(savedDatabase)
        setOriginalUsername(savedUsername)
        setOriginalPassword(savedPassword)
        // Populate connection details
        setDomainOrIp(savedDomainOrIp)
        setPort(savedPort)
        setDatabase(savedDatabase)
        setUsername(savedUsername)
        setPassword('') // Important: clear obfuscated password when editing EHR connection
      }

      setConnectionTestSuccess(false)
      setConnectionTestError(isConnectionError)

      // Determine which values to validate (current form values or saved values for edit mode)
      const domainToValidate = domainOrIp || savedDomainOrIp
      const portToValidate = port || savedPort
      const databaseToValidate = database || savedDatabase
      const usernameToValidate = username || savedUsername
      const passwordToValidate = password || savedPassword

      // Always validate if any field is filled; skip only if ALL are empty
      if (
        domainToValidate.trim() ||
        portToValidate.trim() ||
        databaseToValidate.trim() ||
        usernameToValidate.trim() ||
        passwordToValidate.trim()
      ) {
        // Validate each field independently, only if non-empty
        let allValid = true
        if (domainToValidate.trim()) {
          setDomainValidated(true)
          allValid = validateDomainOrIp(domainToValidate) && allValid
        } else {
          setDomainValidated(false)
          setDomainError(undefined)
        }
        if (portToValidate.trim()) {
          setPortValidated(true)
          allValid = validatePort(portToValidate) && allValid
        } else {
          setPortValidated(false)
          setPortError(undefined)
        }
        if (databaseToValidate.trim()) {
          setDatabaseValidated(true)
          allValid = validateDatabase(databaseToValidate) && allValid
        } else {
          setDatabaseValidated(false)
          setDatabaseError(undefined)
        }
        if (usernameToValidate.trim()) {
          setUsernameValidated(true)
          allValid = validateUsername(usernameToValidate) && allValid
        } else {
          setUsernameValidated(false)
          setUsernameError(undefined)
        }
        if (passwordToValidate.trim()) {
          setPasswordValidated(true)
          allValid = validatePassword(passwordToValidate) && allValid
        } else {
          setPasswordValidated(false)
          setPasswordError(undefined)
        }
        setCurrentStep('connect')
      } else {
        // All fields are empty, do not show validation errors and proceed
        setDomainValidated(false)
        setPortValidated(false)
        setDatabaseValidated(false)
        setUsernameValidated(false)
        setPasswordValidated(false)
        setDomainError(undefined)
        setPortError(undefined)
        setDatabaseError(undefined)
        setUsernameError(undefined)
        setPasswordError(undefined)
        setCurrentStep('connect')
      }
    } else if (currentStep === 'connect') {
      // Validate all connection fields at once
      let hasErrors = false

      // Validate domain/IP
      if (!validateDomainOrIp(domainOrIp)) {
        setDomainValidated(true)
        hasErrors = true
      }

      // Validate port
      if (!validatePort(port)) {
        setPortValidated(true)
        hasErrors = true
      }

      // Validate database
      if (!validateDatabase(database)) {
        setDatabaseValidated(true)
        hasErrors = true
      }

      // Validate username
      if (!validateUsername(username)) {
        setUsernameValidated(true)
        hasErrors = true
      }

      // Validate password (skip when testing existing connection by ID)
      if (!(isTest && !isEditConnection) && !validatePassword(password)) {
        setPasswordValidated(true)
        hasErrors = true
      }

      // If any validation failed, don't proceed
      if (hasErrors) return

      // If we already tested connection successfully, move to next step
      if (connectionTestSuccess) {
        setIsSubmitError(false)
        setCurrentStep('confirm')

        // Set focus to CTA button in confirm step
        setTimeout(() => {
          const btn = document.querySelector(
            '[data-testid="complete-setup-btn"]'
          ) as HTMLButtonElement | null
          btn?.focus()
        }, 0)
      } else {
        // Otherwise, test the connection
        handleTestConnection()
      }
    } else if (currentStep === 'confirm') {
      handleSubmit()
    }
  }

  // Focus the appropriate button after connection test state changes
  useEffect(() => {
    // Only focus after a connection test has completed (success or error)
    if (!connectionTestSuccess && !connectionTestError) return

    // First try the ref approach
    if (testConnectionButtonRef.current) {
      testConnectionButtonRef.current.focus()
      // Reset scroll position after connection test
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0
      }
      return
    }

    // Fallback: find the appropriate button via DOM search
    const buttons = document.querySelectorAll('button')
    const visibleButtons = Array.from(buttons).filter(
      btn => !btn.disabled && btn.offsetParent !== null
    )

    // Find the primary action button based on current state
    let targetButton = null

    if (connectionTestSuccess) {
      // After success, focus the last "Next" button (rightmost)
      const nextButtons = visibleButtons.filter(
        btn => btn.textContent?.trim() === 'Next'
      )
      targetButton = nextButtons[nextButtons.length - 1]
    } else {
      // Before/after test, find action button by priority: Test Connection > Try Again > Next
      targetButton =
        visibleButtons.find(
          btn => btn.textContent?.trim() === t('common.labels.testConnection')
        ) ||
        visibleButtons.find(
          btn => btn.textContent?.trim() === t('common.labels.tryAgain')
        ) ||
        visibleButtons
          .filter(btn => btn.textContent?.trim() === t('common.labels.next'))
          .pop()
    }

    targetButton?.focus()
    // Reset scroll position after connection test
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0
    }
  }, [connectionTestSuccess, connectionTestError])

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0
    }
  }, [currentStep])

  const handleTestConnection = (overrideValues?: {
    host?: string
    port?: string
    database?: string
    user?: string
    password?: string
  }) => {
    // Use override values if provided, otherwise use current state
    const hostValue = overrideValues?.host ?? domainOrIp
    const portValue = overrideValues?.port ?? port
    const databaseValue = overrideValues?.database ?? database
    const userValue = overrideValues?.user ?? username
    const passwordValue = overrideValues?.password ?? password

    // Validate connection info before sending test
    const isDomainValid = validateDomainOrIp(hostValue)
    const isPortValid = validatePort(portValue)
    const isDatabaseValid = validateDatabase(databaseValue)
    const isUsernameValid = validateUsername(userValue)
    // Skip password validation when testing existing connection by ID
    const isPasswordValid =
      isTest && !isEditConnection ? true : validatePassword(passwordValue)

    setDomainValidated(true)
    setPortValidated(true)
    setDatabaseValidated(true)
    setUsernameValidated(true)
    // Don't mark password as validated when testing existing connection by ID
    setPasswordValidated(!(isTest && !isEditConnection))

    if (
      !isDomainValid ||
      !isPortValid ||
      !isDatabaseValid ||
      !isUsernameValid ||
      !isPasswordValid
    ) {
      return
    }

    // Reset previous test results
    setConnectionTestSuccess(false)
    setConnectionTestError(false)

    // Check if user changed any values when in test + edit mode
    const hasChanged =
      isTest && !isEditConnection ? false : haveConnectionDetailsChanged

    if (hasChanged) {
      // Prepare test connection request
      const testConnectionRequest: ConnectionDomain.ConnectionTestRequest = {
        name: 'Next Gen Connection', // Not supported by frontend yet
        type: 'sql', // Not supported by frontend yet
        frequency: ConnectionDomain.typeguards.ensureConnectionFrequency(
          transferFrequency || selectedOrganization?.frequency
        ),
        time: startTime
          ? startTime?.concat(':00') // Append required seconds
          : selectedOrganization?.frequency_start_time || '',
        config: {
          host: hostValue,
          port: Number.parseInt(portValue, 10),
          database: databaseValue,
          user: userValue,
          password: btoa(passwordValue), // Encode password in base64
          type: 'sql'
        },
        error: null,
        last_processed_at: null
      }

      // Execute the mutation
      connectionMutation.mutate(testConnectionRequest, {
        onSuccess: response => {
          if (response.success) {
            setConnectionTestSuccess(true)
            setConnectionTestError(false)
          } else {
            // Handle case when API returns 200 but with success: false
            setConnectionTestSuccess(false)
            setConnectionTestError(true)
            setConnectionTestErrorTitle(response.error || '')
            setConnectionTestErrorDescription(response.message || '')
          }
          // Focus is now handled by useEffect
        },
        onError: connectionError => {
          const error =
            connectionError && typeof connectionError === 'object'
              ? (connectionError as {
                  response?: {
                    status?: number
                    statusText?: string
                    data?: { error?: string }
                  }
                  message?: string
                })
              : undefined
          const errorTitle = error?.response?.status
            ? `${t('common.labels.statusCode')}: ${error.response?.status} ${error.response?.statusText}`
            : t('common.labels.errorDetails')
          const errorDescription =
            error?.response?.data?.error ||
            error?.message ||
            t('common.errors.unknown')
          setConnectionTestSuccess(false)
          setConnectionTestError(true)
          setConnectionTestErrorTitle(errorTitle)
          setConnectionTestErrorDescription(errorDescription)
          // Focus is now handled by useEffect
        }
      })
    } else {
      // Fields have not changed: test by connectionId
      setIsTestingExistingConnection(true)
      testConnectionQuery
        .refetch()
        .then(({ data, error }) => {
          if (error) {
            const err =
              typeof error === 'object'
                ? (error as {
                    response?: {
                      status?: number
                      statusText?: string
                      data?: { error?: string }
                    }
                    message?: string
                  })
                : undefined
            const errorTitle = err?.response?.status
              ? `${t('common.labels.statusCode')}: ${err.response?.status} ${err.response?.statusText}`
              : t('common.labels.errorDetails')
            const errorDescription =
              err?.response?.data?.error || t('common.errors.unknown')
            setConnectionTestSuccess(false)
            setConnectionTestError(true)
            setConnectionTestErrorTitle(errorTitle)
            setConnectionTestErrorDescription(errorDescription)
          } else if (data?.success) {
            setConnectionTestSuccess(true)
            setConnectionTestError(false)
          } else {
            setConnectionTestSuccess(false)
            setConnectionTestError(true)
            setConnectionTestErrorTitle(data?.error || '')
            setConnectionTestErrorDescription(data?.message || '')
          }
        })
        .catch(error => {
          setConnectionTestSuccess(false)
          setConnectionTestError(true)
          setConnectionTestErrorTitle(error.name || '')
          setConnectionTestErrorDescription(error.message || '')
        })
        .finally(() => {
          setIsTestingExistingConnection(false)
        })
    }
  }

  const handlePrevStep = () => {
    if (isTest && isEditConnection && connectionTestSuccess) {
      setConnectionTestSuccess(false)
    } else if (currentStep === 'connect') {
      setCurrentStep('create')
    } else if (currentStep === 'confirm') {
      setConnectionTestSuccess(false)
      setConnectionTestError(false)
      setCurrentStep('connect')
    }
  }

  const handleClose = () => {
    onClose()
    setTimeout(() => resetForm(), 0)
  }

  const handleEditConnection = () => {
    setConnectionTestSuccess(false)
    setConnectionTestError(false)
    setConnectionTestErrorTitle('')
    setConnectionTestErrorDescription('')
    setIsEditConnection(true)
    setPassword('') // Important: clear obfuscated password when editing EHR connection
  }

  const handleSaveConnection = () => {
    // Prepare connection update request
    const connectionRequest: ConnectionDomain.ConnectionData = {
      name: 'Next Gen Connection', // Not supported by frontend yet
      type: 'sql' as const, // Not supported by frontend yet
      frequency: ConnectionDomain.typeguards.ensureConnectionFrequency(
        transferFrequency || selectedOrganization?.frequency
      ),
      time: startTime
        ? startTime?.concat(':00') // Append required seconds
        : selectedOrganization?.frequency_start_time || '',
      config: {
        host: domainOrIp,
        port: Number.parseInt(port, 10),
        database: database,
        user: username,
        password: btoa(password) // Encode password in base64
      }
    }

    // Execute the mutation with connectionId and request
    organizationConnectionMutation.mutate(
      {
        connectionId: selectedOrganization?.connection_id || '',
        request: connectionRequest
      },
      {
        onSuccess: response => {
          if (response.id) {
            setConnectionTestSuccess(true)
            setConnectionTestError(false)

            // Show success toast
            toast({
              title: t('routes.ehrConnection.editOrganization.success.title'),
              description: (
                <TypedTrans
                  i18nKey="routes.ehrConnection.editOrganization.success.description"
                  values={{
                    name
                  }}
                />
              ),
              variant: 'success'
            })

            // Close edit organization modal
            onClose()
            resetForm()
          } else {
            // Handle API 200 response but with success: false
            setConnectionTestSuccess(false)
            setConnectionTestError(true)
            setConnectionTestErrorTitle(t('common.labels.errorDetails'))
            setConnectionTestErrorDescription(
              response.error || t('common.errors.unknown')
            )
            logError('Connection save failed:', response.error)
          }
        },
        onError: err => {
          const error =
            err && typeof err === 'object'
              ? (err as {
                  response?: {
                    status?: number
                    statusText?: string
                  }
                  message?: string
                })
              : undefined
          const errorTitle = error?.response?.status
            ? `${t('common.labels.statusCode')}: ${error.response?.status} ${error.response?.statusText}`
            : t('common.labels.errorDetails')
          const errorDescription = error?.message || t('common.errors.unknown')

          setConnectionTestSuccess(false)
          setConnectionTestError(true)
          setConnectionTestErrorTitle(errorTitle)
          setConnectionTestErrorDescription(errorDescription)
          logError('Error saving connection:', err)
        }
      }
    )
  }

  const handleSubmit = () => {
    setIsSubmitError(false)

    if (isEdit) {
      // Update organization
      const orgData: OrganizationDomain.OrganizationUpdateRequest = {
        name,
        description,
        ehr_vendor_id: ehrVendor,
        administrators: adminIds
      }

      // Check if we need to save connection as well
      const needsConnectionSave = haveConnectionDetailsChanged

      if (needsConnectionSave) {
        // Prepare connection update request
        const connectionRequest: ConnectionDomain.ConnectionData = {
          name: 'Next Gen Connection', // Not supported by frontend yet
          type: 'sql' as const, // Not supported by frontend yet
          frequency:
            ConnectionDomain.typeguards.ensureConnectionFrequency(
              transferFrequency
            ),
          time: startTime.concat(':00'), // Append required seconds
          config: {
            host: domainOrIp,
            port: Number.parseInt(port, 10),
            database: database,
            user: username,
            password: btoa(password) // Encode password in base64
          }
        }

        // Execute both mutations together using Promise.all
        Promise.all([
          new Promise<OrganizationDomain.OrganizationUpdateResponse>(
            (resolve, reject) => {
              organizationUpdateMutation.mutate(
                { id: selectedOrganization?.id || '', data: orgData },
                {
                  onSuccess: response => {
                    if (response.id) {
                      resolve(response)
                    } else {
                      reject(
                        new Error(
                          'Organization update failed: Invalid response'
                        )
                      )
                    }
                  },
                  onError: err => reject(err)
                }
              )
            }
          ),
          new Promise<ConnectionDomain.ConnectionUpdateResponse>(
            (resolve, reject) => {
              organizationConnectionMutation.mutate(
                {
                  connectionId: selectedOrganization?.connection_id || '',
                  request: connectionRequest
                },
                {
                  onSuccess: response => {
                    if (response.id) {
                      resolve(response)
                    } else {
                      reject(
                        new Error(response.error || 'Connection save failed')
                      )
                    }
                  },
                  onError: err => reject(err)
                }
              )
            }
          )
        ])
          .then(([organization, connection]) => {
            // Both operations succeeded
            toast({
              title: t('routes.ehrConnection.editOrganization.success.title'),
              description: (
                <TypedTrans
                  i18nKey="routes.ehrConnection.editOrganization.success.description"
                  values={{
                    name: organization.name ?? '-'
                  }}
                />
              ),
              variant: 'success'
            })

            // Creates a new object that combines organization data with frequency and start time from connection data
            const updatedOrganization = {
              id: organization.id,
              name: organization.name,
              description: organization.description,
              connection_id: organization.connection_id,
              ehr_vendor_id: organization.ehr_vendor_id,
              frequency: connection.frequency, // Take frequency from connection response
              frequency_start_time: connection.time, // Take start time from connection response
              administrators: organization.administrators,
              status: organization.status,
              notes: organization.notes,
              updated_at: organization.updated_at
            }

            // Update the organization list cache with the updated organization
            const existingOrganizations =
              queryClient.getQueryData<OrganizationDomain.OrganizationsSummaryGetResponse>(
                ['getOrganizationList', {}]
              )
            if (existingOrganizations) {
              queryClient.setQueryData(
                ['getOrganizationList', {}],
                existingOrganizations.map(organization =>
                  organization.id === selectedOrganization?.id
                    ? updatedOrganization
                    : organization
                )
              )
            }

            onSubmit(updatedOrganization)
            handleClose()
            // Reset scroll position after submit
            if (scrollContainerRef.current) {
              scrollContainerRef.current.scrollTop = 0
            }
          })
          .catch(err => {
            // Either operation failed
            setIsSubmitError(true)
            logError('Error updating organization or connection:', err)
          })
      } else {
        // Only update organization (no connection changes)
        organizationUpdateMutation.mutate(
          { id: selectedOrganization?.id || '', data: orgData },
          {
            onSuccess: (
              response: OrganizationDomain.OrganizationUpdateResponse
            ) => {
              if (response.id) {
                // Show success toast
                toast({
                  title: t(
                    'routes.ehrConnection.editOrganization.success.title'
                  ),
                  description: (
                    <TypedTrans
                      i18nKey="routes.ehrConnection.editOrganization.success.description"
                      values={{
                        name: response.name ?? '-'
                      }}
                    />
                  ),
                  variant: 'success'
                })

                // Update the organization list cache with the updated organization
                const existingOrganizations =
                  queryClient.getQueryData<OrganizationDomain.OrganizationsSummaryGetResponse>(
                    ['getOrganizationList', {}]
                  )
                if (existingOrganizations) {
                  const updatedOrganization = {
                    id: response.id,
                    name: response.name,
                    description: response.description,
                    connection_id: response.connection_id,
                    ehr_vendor_id: response.ehr_vendor_id,
                    frequency:
                      ConnectionDomain.typeguards.ensureConnectionFrequency(
                        response.frequency
                      ),
                    frequency_start_time: response.frequency_start_time,
                    administrators: response.administrators,
                    status: response.status,
                    updated_at: response.updated_at
                  }
                  queryClient.setQueryData(
                    ['getOrganizationList', {}],
                    existingOrganizations.map(organization =>
                      organization.id === selectedOrganization?.id
                        ? updatedOrganization
                        : organization
                    )
                  )
                }

                onSubmit(response)
                handleClose()
                // Reset scroll position after submit
                if (scrollContainerRef.current) {
                  scrollContainerRef.current.scrollTop = 0
                }
              } else {
                // Handle API 200 response but with invalid structure
                setIsSubmitError(true)
                logError(
                  'Organization update failed: Invalid response structure'
                )
              }
            },
            onError: err => {
              setIsSubmitError(true)
              logError('Error updating organization:', err)
            }
          }
        )
      }
    } else {
      // Create organization
      const orgData: OrganizationDomain.OrganizationCreateRequest = {
        name,
        description,
        ehr_vendor_id: ehrVendor,
        administrators: adminIds,
        connection: {
          name: 'Next Gen Connection', // Not supported by frontend yet
          type: 'sql' as const, // Not supported by frontend yet
          frequency:
            ConnectionDomain.typeguards.ensureConnectionFrequency(
              transferFrequency
            ),
          time: startTime.concat(':00'), // Append required seconds
          config: {
            host: domainOrIp,
            port: Number.parseInt(port, 10),
            database: database,
            user: username,
            password: btoa(password) // Encode password in base64
          }
        }
      }

      // Execute the mutation
      organizationCreateMutation.mutate(orgData, {
        onSuccess: (
          response: OrganizationDomain.OrganizationUpdateResponse
        ) => {
          if (response.id) {
            // Show success toast
            toast({
              title: t(
                'routes.ehrConnection.createOrganization.steps.confirm.success.title'
              ),
              description: (
                <TypedTrans
                  i18nKey="routes.ehrConnection.createOrganization.steps.confirm.success.description"
                  values={{
                    name
                  }}
                />
              ),
              variant: 'success'
            })

            // Update the organization list cache with the newly created organization
            const existingOrganizations =
              queryClient.getQueryData<OrganizationDomain.OrganizationsSummaryGetResponse>(
                ['getOrganizationList', {}]
              )
            if (existingOrganizations) {
              queryClient.setQueryData(
                ['getOrganizationList', {}],
                [...existingOrganizations, response]
              )
            }

            // Explicitly pass back all the fields AND add frequency and start time optimistically since they are missing from the response
            onSubmit({
              id: response.id,
              name: response.name,
              description: response.description,
              connection_id: response.connection_id,
              ehr_vendor_id: response.ehr_vendor_id,
              administrators: response.administrators,
              status: response.status,
              updated_at: response.updated_at,
              created_at: response.created_at,
              notes: response.notes,
              frequency: transferFrequency || 'daily', // This field is missing from the create org response
              frequency_start_time: startTime || '' // This field is missing from the create org response
            })
            handleClose()
            // Reset scroll position after submit
            if (scrollContainerRef.current) {
              scrollContainerRef.current.scrollTop = 0
            }
          } else {
            // Handle API 200 response but with success:false
            setIsSubmitError(true)
            logError('Organization creation failed: Invalid response structure')
          }
        },
        onError: err => {
          setIsSubmitError(true)
          logError('Error creating organization:', err)
        }
      })
    }
  }

  // Ensures fields are overflowing properly
  const [fieldsMaxHeight, setFieldsMaxHeight] = useState<number>(350)

  useEffect(() => {
    function updateMaxHeight() {
      // Adjust these values as needed for your header/footer heights
      const offset = 400
      const max = window.innerHeight - offset
      setFieldsMaxHeight(max > 100 ? max : 100) // set a minimum for usability
    }
    updateMaxHeight()
    window.addEventListener('resize', updateMaxHeight)
    return () => window.removeEventListener('resize', updateMaxHeight)
  }, [])

  const autoScrollStyle = 'screen:overflow-y-auto -ml-4 pl-4 -mr-4 pr-4 pb-4'

  // Content for each step
  const renderStepContent = () => {
    switch (currentStep) {
      case 'create':
        return (
          <>
            <div className="text-2xl font-semibold mb-3">
              {t(
                isEdit
                  ? 'routes.ehrConnection.editOrganization.title'
                  : 'routes.ehrConnection.createOrganization.steps.create.title'
              )}
            </div>
            <div className="text-sm mb-6 text-gray-500 dark:text-gray-400">
              {t(
                isEdit
                  ? 'routes.ehrConnection.editOrganization.description'
                  : 'routes.ehrConnection.createOrganization.steps.create.description'
              )}
            </div>

            <div
              ref={scrollContainerRef}
              className={`flex flex-col gap-4 ${autoScrollStyle}`}
              style={{ maxHeight: fieldsMaxHeight }}
            >
              <div className="flex flex-col gap-2">
                <TextField
                  autoFocus
                  id="org-name"
                  label={t('common.labels.organizationName')}
                  type="text"
                  value={name}
                  maxLength={150}
                  onChange={value => {
                    setName(String(value))
                    // Clear any previous error when user types
                    if (nameError) {
                      setNameError(false)
                      setNameErrorMessage(undefined)
                    }
                  }}
                  placeholder={t(
                    'routes.ehrConnection.createOrganization.steps.create.enterName'
                  )}
                  isDisabled={isLoading}
                  isInvalid={nameError}
                  errorMessage={nameErrorMessage}
                  autoComplete="off"
                />
              </div>

              <div className="flex flex-col gap-2">
                <TextField
                  id="org-description"
                  label={t('common.labels.description')}
                  type="text"
                  value={description}
                  onChange={value => setDescription(String(value))}
                  placeholder={t(
                    'routes.ehrConnection.createOrganization.steps.create.enterDescription'
                  )}
                  isDisabled={isLoading}
                  autoComplete="off"
                />
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <BasicSelect
                    label={t('common.labels.transferFrequency')}
                    selectedKey={transferFrequency}
                    onSelectionChange={value => {
                      setTransferFrequency(
                        ConnectionDomain.typeguards.ensureConnectionFrequency(
                          value
                        )
                      )
                      // Clear error when user selects a value
                      if (transferFrequencyError) {
                        setTransferFrequencyError(false)
                      }
                    }}
                    placeholder={t(
                      'routes.ehrConnection.createOrganization.steps.create.selectFrequency'
                    )}
                    isRequired={true}
                    isDisabled={isLoading}
                    isInvalid={transferFrequencyError}
                    errorMessage={
                      transferFrequencyError
                        ? t('common.errors.fieldRequired')
                        : undefined
                    }
                  >
                    <ListBoxItem
                      id={ensureValue<ConnectionDomain.ConnectionFrequency>(
                        'hourly'
                      )}
                      textValue={t('common.labels.hourly')}
                    >
                      {t('common.labels.hourly')}
                    </ListBoxItem>
                    <ListBoxItem
                      id={ensureValue<ConnectionDomain.ConnectionFrequency>(
                        'every 12 hours'
                      )}
                      textValue={t('common.labels.every12Hours')}
                    >
                      {t('common.labels.every12Hours')}
                    </ListBoxItem>
                    <ListBoxItem
                      id={ensureValue<ConnectionDomain.ConnectionFrequency>(
                        'daily'
                      )}
                      textValue={t('common.labels.daily')}
                    >
                      {t('common.labels.daily')}
                    </ListBoxItem>
                  </BasicSelect>
                </div>

                <div className="flex-1">
                  <StartTimeSelect
                    selectedKey={startTime}
                    onSelectionChange={value => {
                      setStartTime(
                        EhrConnectionStore.validateAndNormalizeTime(
                          String(value)
                        )
                      )
                      // Clear error when user selects a value
                      if (startTimeError) {
                        setStartTimeError(false)
                      }
                    }}
                    isDisabled={isLoading}
                    isInvalid={startTimeError}
                    errorMessage={
                      startTimeError
                        ? t('common.errors.fieldRequired')
                        : undefined
                    }
                  />
                </div>
              </div>

              <AdminsSelect
                selectedIds={adminIds}
                onSelectionChange={value => {
                  setAdminIds(value)
                  // Clear error when user selects admins
                  if (adminIdsError) {
                    setAdminIdsError(false)
                  }
                }}
                isDisabled={isLoading}
                isInvalid={adminIdsError}
                errorMessage={
                  adminIdsError ? t('common.errors.fieldRequired') : undefined
                }
              />

              <div className="flex gap-4">
                <div className="flex-1">
                  <BasicSelect
                    label={t('common.labels.systemVendor')}
                    selectedKey={ehrVendor}
                    onSelectionChange={value => {
                      setEhrVendor(String(value))
                      // Clear error when user selects a vendor
                      if (ehrVendorError) {
                        setEhrVendorError(false)
                      }
                    }}
                    placeholder={t(
                      'routes.ehrConnection.createOrganization.steps.create.selectVendor'
                    )}
                    isRequired={true}
                    isDisabled={isLoading}
                    isInvalid={ehrVendorError}
                    errorMessage={
                      ehrVendorError
                        ? t('common.errors.fieldRequired')
                        : undefined
                    }
                  >
                    {ehrVendors.map(vendor => (
                      <ListBoxItem
                        key={vendor.id}
                        id={vendor.id}
                        textValue={vendor.name}
                      >
                        {vendor.name}
                      </ListBoxItem>
                    ))}
                  </BasicSelect>
                </div>
              </div>
            </div>
          </>
        )
      case 'connect':
        return (
          <>
            <div
              className={`text-2xl font-semibold mb-3 ${isTest ? '-mt-4' : ''}`}
            >
              {t(
                isTest
                  ? `routes.ehrConnection.testConnection.${isEditConnection ? 'editTitle' : 'title'}`
                  : 'routes.ehrConnection.createOrganization.steps.connect.formTitle',
                {
                  vendor:
                    ehrVendors.find(vendor => vendor.id === ehrVendor)?.name ||
                    t('routes.ehrConnection.columns.system')
                }
              )}
            </div>
            <div className="text-sm mb-6 text-gray-500 dark:text-gray-400">
              {t(
                isTest && !isEditConnection
                  ? 'routes.ehrConnection.testConnection.description'
                  : 'routes.ehrConnection.createOrganization.steps.connect.description'
              )}
            </div>

            <div
              ref={scrollContainerRef}
              className={`flex flex-col gap-4 ${autoScrollStyle}`}
              style={{ maxHeight: fieldsMaxHeight }}
            >
              {/* Connection success message */}
              {connectionTestSuccess && (
                <div className="text-sm flex items-center gap-2 p-4 rounded-lg bg-[#DDF8DE] dark:bg-green-900/30 border border-[#077D56] dark:border-green-800">
                  <div className="flex items-start">
                    <div className="mr-2">
                      <PlugIcon size={20} />
                    </div>
                    <div className="flex-1">
                      <div className="font-bold">
                        {t(
                          'routes.ehrConnection.createOrganization.steps.connect.success.title'
                        )}
                      </div>
                      <p className="pt-2">
                        {t(
                          'routes.ehrConnection.createOrganization.steps.connect.success.description',
                          {
                            vendor:
                              ehrVendors?.find(ehr => ehr.id === ehrVendor)
                                ?.name || 'EHR system'
                          }
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Connection test result message */}
              {connectionTestError && (
                <>
                  <div className="flex flex-col">
                    <div className="text-sm p-4 rounded-lg bg-[#F8D4D4] dark:bg-red-900/30 border border-[#DC2626] dark:border-red-800">
                      <div className="flex items-start gap-2">
                        <div className="mr-2">
                          <PlugIcon size={20} />
                        </div>
                        <div className="flex-1">
                          <div className="font-bold">
                            {t(
                              'routes.ehrConnection.createOrganization.steps.connect.failure.title'
                            )}
                          </div>
                          <p className="pt-2">
                            {t(
                              'routes.ehrConnection.createOrganization.steps.connect.failure.description'
                            )}
                          </p>
                          <p>
                            <ContactSupportLink />
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Accordion type="single" collapsible>
                    <AccordionItem
                      value="item-1"
                      className="bg-neutral-100 dark:bg-neutral-800 border-0"
                    >
                      <AccordionTrigger className="text-sm font-semibold hover:no-underline">
                        {connectionTestErrorTitle ||
                          t(
                            'routes.ehrConnection.createOrganization.steps.connect.failure.errorDetails'
                          )}
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="opacity-80">
                          {connectionTestErrorDescription ||
                            t('common.errors.errorTestingConnection')}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </>
              )}

              <div className="flex gap-4">
                <div className="flex-grow">
                  <TextField
                    id="domain-or-ip"
                    label={t('common.labels.domainOrIp')}
                    type="text"
                    placeholder={t(
                      'routes.ehrConnection.createOrganization.steps.connect.enterIp'
                    )}
                    isReadOnly={
                      (isTest && !isEditConnection) || connectionTestSuccess
                    }
                    isDisabled={isLoading || connectionMutation.isPending}
                    className={
                      (isTest && !isEditConnection) || connectionTestSuccess
                        ? `${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`
                        : ''
                    }
                    autoComplete="off"
                    value={domainOrIp}
                    onChange={value => {
                      setDomainOrIp(String(value))
                      // Clear error when user types
                      if (domainError) {
                        setDomainError(undefined)
                      }
                    }}
                    isInvalid={domainValidated && domainError !== undefined}
                    errorMessage={domainError}
                  />
                </div>
                <div className="mt-[33px] -m-3">:</div>
                <div className="w-32">
                  <TextField
                    id="port"
                    label={t('common.labels.port')}
                    type="text"
                    maxLength={5}
                    placeholder={t(
                      'routes.ehrConnection.createOrganization.steps.connect.enterPort'
                    )}
                    isReadOnly={
                      (isTest && !isEditConnection) || connectionTestSuccess
                    }
                    isDisabled={isLoading || connectionMutation.isPending}
                    className={
                      (isTest && !isEditConnection) || connectionTestSuccess
                        ? `${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`
                        : ''
                    }
                    autoComplete="off"
                    value={port}
                    onChange={value => {
                      setPort(String(value))
                      // Clear error when user types
                      if (portError) {
                        setPortError(undefined)
                      }
                    }}
                    isInvalid={portValidated && portError !== undefined}
                    errorMessage={portError}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <TextField
                  id="database"
                  label={t('common.labels.database')}
                  type="text"
                  placeholder={t(
                    'routes.ehrConnection.createOrganization.steps.connect.enterDatabase'
                  )}
                  isReadOnly={
                    (isTest && !isEditConnection) || connectionTestSuccess
                  }
                  isDisabled={isLoading || connectionMutation.isPending}
                  className={
                    (isTest && !isEditConnection) || connectionTestSuccess
                      ? `${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`
                      : ''
                  }
                  autoComplete="off"
                  value={database}
                  onChange={value => {
                    setDatabase(String(value))
                    // Clear error when user types
                    if (databaseError) {
                      setDatabaseError(undefined)
                    }
                  }}
                  isInvalid={databaseValidated && databaseError !== undefined}
                  errorMessage={databaseError}
                />
              </div>

              <div className="flex flex-col gap-2">
                <TextField
                  id="username"
                  label={t('common.labels.username')}
                  type="text"
                  placeholder={t(
                    'routes.ehrConnection.createOrganization.steps.connect.enterUsername'
                  )}
                  isReadOnly={
                    (isTest && !isEditConnection) || connectionTestSuccess
                  }
                  isDisabled={isLoading || connectionMutation.isPending}
                  className={
                    (isTest && !isEditConnection) || connectionTestSuccess
                      ? `${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`
                      : ''
                  }
                  autoComplete="off"
                  value={username}
                  onChange={value => {
                    setUsername(String(value))
                    // Clear error when user types
                    if (usernameError) {
                      setUsernameError(undefined)
                    }
                  }}
                  isInvalid={usernameValidated && usernameError !== undefined}
                  errorMessage={usernameError}
                />
              </div>

              <div className="flex flex-col gap-2">
                <TextField
                  id="password"
                  label={t('common.labels.password')}
                  type="password"
                  placeholder={t(
                    'routes.ehrConnection.createOrganization.steps.connect.enterPassword'
                  )}
                  isReadOnly={
                    (isTest && !isEditConnection) || connectionTestSuccess
                  }
                  isDisabled={isLoading || connectionMutation.isPending}
                  className={
                    (isTest && !isEditConnection) || connectionTestSuccess
                      ? `${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`
                      : ''
                  }
                  autoComplete="off"
                  value={password}
                  onChange={value => {
                    setPassword(String(value))
                    // Clear error when user types
                    if (passwordError) {
                      setPasswordError(undefined)
                    }
                  }}
                  isInvalid={passwordValidated && passwordError !== undefined}
                  errorMessage={passwordError}
                />
              </div>
            </div>
          </>
        )
      case 'confirm':
        return (
          <>
            <div className="text-2xl font-semibold mb-3">
              {t('routes.ehrConnection.createOrganization.steps.confirm.title')}
            </div>
            <div className="text-sm mb-6 text-gray-500 dark:text-gray-400">
              {t(
                'routes.ehrConnection.createOrganization.steps.confirm.description'
              )}
            </div>

            <div
              ref={scrollContainerRef}
              className={`flex flex-col gap-4 ${autoScrollStyle}`}
              style={{ maxHeight: fieldsMaxHeight }}
            >
              {/* Show error message if there was a submission error */}
              {isSubmitError && (
                <div className="text-sm flex items-center gap-2 p-4 rounded-lg bg-[#F8D4D4] dark:bg-red-900/30 border border-[#DC2626] dark:border-red-800">
                  <div className="flex items-start">
                    <div className="mr-2">
                      <AlertTriangleIcon size={20} />
                    </div>
                    <div className="flex-1">
                      <div className="font-bold">
                        {isEdit
                          ? t(
                              'routes.ehrConnection.editOrganization.confirm.failure.title'
                            )
                          : t(
                              'routes.ehrConnection.createOrganization.steps.confirm.failure.title'
                            )}
                      </div>
                      <p className="pt-2">
                        {isEdit
                          ? t(
                              'routes.ehrConnection.editOrganization.confirm.failure.description'
                            )
                          : t(
                              'routes.ehrConnection.createOrganization.steps.confirm.failure.description'
                            )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <TextField
                  label={t('common.labels.organizationName')}
                  id="confirm-org-name"
                  value={name}
                  isReadOnly={true}
                  className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                />
              </div>

              <div>
                <TextField
                  label={t('common.labels.description')}
                  id="confirm-description"
                  value={description}
                  isReadOnly={true}
                  className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                />
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <TextField
                    label={t('common.labels.transferFrequency')}
                    id="confirm-transfer-frequency"
                    value={stringUtils.capitalize(transferFrequency ?? '')}
                    isReadOnly={true}
                    className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                  />
                </div>
                <div className="flex-1">
                  <TextField
                    label={t('common.labels.startTime')}
                    id="confirm-start-time"
                    value={DateTime.fromFormat(startTime, 'HH:mm')
                      .setLocale(i18n.language)
                      .toFormat('h:mm a')}
                    isReadOnly={true}
                    className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                  />
                </div>
              </div>

              <div>
                <AdminsSelect
                  selectedIds={adminIds}
                  isDisabled={true}
                  className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                />
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <TextField
                    label={t('common.labels.systemVendor')}
                    id="confirm-ehr-vendor"
                    value={
                      ehrVendors.find(vendor => vendor.id === ehrVendor)
                        ?.name || t('common.labels.notSpecified')
                    }
                    isReadOnly={true}
                    className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                  />
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-grow">
                  <TextField
                    id="confirm-domain-or-ip"
                    label={t('common.labels.domainOrIp')}
                    type="text"
                    placeholder={t(
                      'routes.ehrConnection.createOrganization.steps.connect.enterIp'
                    )}
                    value={domainOrIp}
                    isReadOnly={true}
                    className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                  />
                </div>
                <div className="mt-[33px] -m-3">:</div>
                <div className="w-32">
                  <TextField
                    id="confirm-port"
                    label={t('common.labels.port')}
                    type="text"
                    value={port}
                    isReadOnly={true}
                    className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                  />
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <TextField
                    id="confirm-database"
                    label={t('common.labels.database')}
                    type="text"
                    value={database}
                    isReadOnly={true}
                    className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                  />
                </div>

                <div className="flex-1">
                  <TextField
                    id="confirm-username"
                    label={t('common.labels.username')}
                    type="text"
                    value={username}
                    isReadOnly={true}
                    className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                  />
                </div>

                <div className="flex-1">
                  <TextField
                    id="confirm-password"
                    label={t('common.labels.password')}
                    type="password"
                    value={password}
                    isReadOnly={true}
                    className={`${dark ? readOnlyStyles.readOnlyDark : readOnlyStyles.readOnly}`}
                  />
                </div>
              </div>
            </div>
          </>
        )
      default:
        return null
    }
  }

  return (
    <Dialog
      className="min-w-[720px] p-6 border-none"
      isOpen={isOpen}
      isDismissable={false}
      closeButton={false}
      modal={true}
      aria-label={
        isEdit
          ? t('routes.ehrConnection.editOrganization.title')
          : t('routes.ehrConnection.createOrganization.button')
      }
    >
      {(isLoading ||
        connectionMutation.isPending ||
        isConnectionLoading ||
        organizationConnectionMutation.isPending ||
        testConnectionQuery.isLoading ||
        isTestingExistingConnection) && <LoadingAnimation block="parent" />}
      <div className="flex flex-col gap-2 relative">
        {!isTest && (
          <OrganizationSteps currentStep={currentStep} isEdit={isEdit} />
        )}

        <div className="flex flex-col">{renderStepContent()}</div>

        <div className="flex justify-between gap-2 mt-8">
          {/* Left panel for back button */}
          <div>
            {isTest && !isEditConnection ? (
              <Button
                variant="outline"
                isDisabled={
                  isLoading ||
                  connectionMutation.isPending ||
                  isTestingExistingConnection
                }
                onClick={handleEditConnection}
                aria-label={t('common.labels.edit')}
              >
                {t('common.labels.edit')}
              </Button>
            ) : (
              (!isEditConnection || connectionTestSuccess) &&
              currentStep !== 'create' && (
                <Button
                  variant="outline"
                  isDisabled={
                    isLoading ||
                    connectionMutation.isPending ||
                    isTestingExistingConnection
                  }
                  onClick={handlePrevStep}
                  aria-label={t('common.labels.back')}
                >
                  {t('common.labels.back')}
                </Button>
              )
            )}
          </div>

          {/* Right panel for action buttons */}
          <div className="flex gap-4">
            {currentStep === 'create' && (
              <>
                <Button
                  variant="outline"
                  isDisabled={isLoading}
                  onClick={handleClose}
                  aria-label={t('common.labels.cancel')}
                >
                  {t('common.labels.cancel')}
                </Button>

                <Button
                  onClick={handleNextStep}
                  isDisabled={isLoading}
                  aria-label={t('common.labels.next')}
                >
                  {t('common.labels.next')}
                </Button>
              </>
            )}

            {currentStep === 'connect' && (
              <>
                <Button
                  variant="outline"
                  isDisabled={
                    isLoading ||
                    connectionMutation.isPending ||
                    isTestingExistingConnection
                  }
                  onClick={handleClose}
                  aria-label={t(
                    `common.labels.${isTest && !isEditConnection ? 'close' : 'cancel'}`
                  )}
                >
                  {t(
                    `common.labels.${isTest && !isEditConnection ? 'close' : 'cancel'}`
                  )}
                </Button>

                {!isTest ||
                isEdit ||
                connectionTestError ||
                isEditConnection ? (
                  <Button
                    ref={testConnectionButtonRef}
                    isDisabled={
                      isLoading ||
                      connectionMutation.isPending ||
                      isTestingExistingConnection
                    }
                    onClick={
                      isEditConnection && connectionTestSuccess
                        ? handleSaveConnection
                        : handleNextStep
                    }
                    aria-label={
                      connectionTestSuccess
                        ? isEditConnection
                          ? t('common.labels.saveChanges')
                          : t('common.labels.next')
                        : t(
                            `common.labels.${isTest && !isEditConnection ? 'tryAgain' : 'testConnection'}`
                          )
                    }
                  >
                    {connectionTestSuccess
                      ? isEditConnection
                        ? t('common.labels.saveChanges')
                        : t('common.labels.next')
                      : t(
                          `common.labels.${isTest && !isEditConnection ? 'tryAgain' : 'testConnection'}`
                        )}
                  </Button>
                ) : null}
              </>
            )}

            {currentStep === 'confirm' && (
              <>
                <Button
                  variant="outline"
                  isDisabled={isLoading}
                  onClick={handleClose}
                  aria-label={t('common.labels.cancel')}
                >
                  {t('common.labels.cancel')}
                </Button>

                <Button
                  onClick={handleSubmit}
                  isDisabled={isLoading}
                  data-testid="complete-setup-btn"
                  aria-label={t(
                    `common.labels.${isEdit ? 'saveChanges' : 'completeSetup'}`
                  )}
                >
                  {t(
                    `common.labels.${isEdit ? 'saveChanges' : 'completeSetup'}`
                  )}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
})

export default EditOrganizationModal
