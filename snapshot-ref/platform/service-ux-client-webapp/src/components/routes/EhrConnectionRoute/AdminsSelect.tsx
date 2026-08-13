import { useQueryClient } from '@tanstack/react-query'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo, useState } from 'react'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import {
  BasicPicker,
  BasicTag,
  BasicTagGroup,
  TextField,
  useFormContext
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetUserAccountsQuery } from '@/src/queries/useGetUserAccountsQuery'
import { usePostUserUpsertMutation } from '@/src/queries/usePostUserUpsertMutation'

interface AdminsSelectProps {
  selectedIds?: string[]
  onSelectionChange?: (value: string[]) => void
  /**
   * Called when one or more selected admin IDs are not found in the backend user list
   * and are therefore removed from the selection.
   * Provides the list of removed email IDs so the caller can notify the user.
   */
  onInvalidAdminsFiltered?: (removedIds: string[]) => void
  isDisabled?: boolean
  isInvalid?: boolean
  errorMessage?: string
  className?: string
  testIdKey?: string
  label?: string
}

/**
 * Reusable component for selecting admin users with the ability to create new admins
 */
export const AdminsSelect = observer(function AdminsSelect({
  selectedIds = [],
  onSelectionChange,
  onInvalidAdminsFiltered,
  isDisabled,
  isInvalid = false,
  errorMessage,
  className,
  testIdKey,
  label
}: AdminsSelectProps) {
  const { t } = useTypedI18n()
  const { error: logError } = useDebugLog()
  const queryClient = useQueryClient()
  const ctx = useFormContext()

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
      const removedIds = selectedIds.filter(
        id => !validSelectedIds.includes(id)
      )
      onSelectionChange(validSelectedIds)
      onInvalidAdminsFiltered?.(removedIds)
    }
  }, [
    usersFromBackend,
    selectedIds,
    locallyCreatedAdmins,
    onSelectionChange,
    onInvalidAdminsFiltered
  ])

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

  // Static read-only: render emails as pill-shaped tags
  if (ctx?.isReadOnly && ctx?.readOnlyMode === 'static') {
    const tagItems = selectedIds.map(id => ({
      id,
      name: adminUsers.find(u => u.id === id)?.name ?? id
    }))

    if (tagItems.length === 0) {
      return (
        <TextField
          label={label ?? t('common.labels.assignAdmins')}
          isReadOnly
          readOnlyMode="static"
          className={className}
        />
      )
    }

    return (
      <BasicTagGroup
        label={label ?? t('common.labels.assignAdmins')}
        items={tagItems}
        className={className}
      >
        {(item: { id: string; name: string }) => (
          <BasicTag shape="pill" variant="outline">
            {item.name}
          </BasicTag>
        )}
      </BasicTagGroup>
    )
  }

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
          variant: 'success',
          testIdKey: 'ehr-admin-created'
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
      onError: (err: unknown) => {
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
          variant: 'destructive',
          testIdKey: 'ehr-admin-create-failed'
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
        label={label ?? t('common.labels.assignAdmins')}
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
        isDisabled={isDisabled || ctx?.isDisabled}
        isLoading={isUsersLoading || isUsersError || ctx?.isLoading}
        triggerLabelMode="tags"
        textVariant="text"
        isInvalid={isInvalid}
        errorMessage={errorMessage}
        testIdKey={testIdKey}
      />
    </div>
  )
})
