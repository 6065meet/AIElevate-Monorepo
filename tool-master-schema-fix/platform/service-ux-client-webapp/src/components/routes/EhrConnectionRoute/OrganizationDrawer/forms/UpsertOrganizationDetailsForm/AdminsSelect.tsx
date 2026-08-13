import { useQueryClient } from '@tanstack/react-query'
import { observer } from 'mobx-react-lite'
import { useEffect, useMemo, useRef, useState } from 'react'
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

const TRANS_BASE =
  'routes.ehrConnection.2.createOrganization.steps.create' as const
const TRANS_BASE_CREATE_ADMIN = `${TRANS_BASE}.createNewAdmin` as const

interface AdminsSelectProps {
  selectedIds?: string[]
  onSelectionChange?: (value: string[]) => void
  /**
   * Called whenever the set of known-valid admin emails changes (backend list
   * + any locally-created admins). The store uses this to detect and remove
   * invalid selections, show the destructive toast, and trigger field
   * validation — keeping that logic out of the component.
   */
  onKnownAdminEmailsChanged?: (validEmails: string[]) => void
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
  onKnownAdminEmailsChanged,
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

  // Use a ref so the callback can be read inside the effect without being a dep.
  // The effect should only re-run when the SOURCE DATA changes (usersFromBackend
  // or locallyCreatedAdmins), not when the callback reference changes on each
  // parent render or when MobX-driven selectedIds changes due to a form reset.
  const onKnownAdminEmailsChangedRef = useRef(onKnownAdminEmailsChanged)
  onKnownAdminEmailsChangedRef.current = onKnownAdminEmailsChanged

  // Log error to console when user fetch fails
  useEffect(() => {
    if (isUsersError) {
      logError('Failed to load admin users', userError)
    }
  }, [isUsersError, userError, logError])

  // Notify the store of the current set of known-valid admin emails whenever
  // the backend user list or locally-created admins change. The store owns the
  // invalid-admin detection, toast, and field validation logic — this effect is
  // intentionally side-effect-free on its own.
  useEffect(() => {
    if (!usersFromBackend) return

    const backendAdminEmails = usersFromBackend
      .filter(user => user.roles.some(role => role === USER_ROLES.ADMIN))
      .map(user => user.email)

    const allValidEmails = [
      ...backendAdminEmails,
      ...locallyCreatedAdmins.map(admin => admin.id)
    ]

    onKnownAdminEmailsChangedRef.current?.(allValidEmails)
  }, [usersFromBackend, locallyCreatedAdmins])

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
          testIdKey={testIdKey}
        />
      )
    }

    return (
      <BasicTagGroup
        label={label ?? t('common.labels.assignAdmins')}
        items={tagItems}
        className={className}
        testIdKey={testIdKey}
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
          title: t(`${TRANS_BASE_CREATE_ADMIN}.success.title`),
          description: (
            <TypedTrans
              i18nKey={`${TRANS_BASE_CREATE_ADMIN}.success.description`}
              values={{
                email: newUserEmail
              }}
            />
          ),
          variant: 'success',
          testIdKey: 'ehr-admin-created'
        })

        // Optimistically update the cache with the new user so that after
        // component remounts (e.g. wizard step navigation) the new admin is
        // present in the backend user list and won't be stripped by the
        // invalid-admins filter.
        //
        // The cache can be in two shapes depending on which flow last wrote it:
        //   - UserAccountsGetResponse ({ accounts: [...] }) — raw queryFn shape
        //   - UserAccount[]           — flat array written by the legacy flow
        // Both cases are handled so this update is never a silent no-op.
        const newAccount: UserDomain.UserAccount = {
          name: '',
          email: newUserEmail,
          roles: [USER_ROLES.ADMIN],
          active: true
        }

        const cachedData = queryClient.getQueryData<
          UserDomain.UserAccountsGetResponse | UserDomain.UserAccount[]
        >(['getUsers', {}])

        if (Array.isArray(cachedData)) {
          // Legacy flat-array shape (written by the legacy EHR flow)
          if (!cachedData.some(user => user.email === newUserEmail)) {
            queryClient.setQueryData<UserDomain.UserAccount[]>(
              ['getUsers', {}],
              [...cachedData, newAccount]
            )
          }
        } else if (cachedData?.accounts) {
          // Raw response shape (written by queryFn)
          if (!cachedData.accounts.some(user => user.email === newUserEmail)) {
            queryClient.setQueryData<UserDomain.UserAccountsGetResponse>(
              ['getUsers', {}],
              {
                ...cachedData,
                accounts: [...cachedData.accounts, newAccount]
              }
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
          title: t(`${TRANS_BASE_CREATE_ADMIN}.failure.title`),
          description: (
            <TypedTrans
              i18nKey={`${TRANS_BASE_CREATE_ADMIN}.failure.description`}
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
    : t(`${TRANS_BASE}.selectAdmins`)
  return (
    <div className={className}>
      <BasicPicker
        label={label ?? t('common.labels.assignAdmins')}
        options={adminUsers}
        optionKey="id"
        optionLabel="name"
        placeholder={placeholderText}
        selectedIds={selectedIds}
        createNewUserLabel={t(`${TRANS_BASE_CREATE_ADMIN}.label`)}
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
