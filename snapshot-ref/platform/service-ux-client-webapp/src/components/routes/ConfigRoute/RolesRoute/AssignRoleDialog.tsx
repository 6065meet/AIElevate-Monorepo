import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BasicPicker, Button, Dialog } from '@/service-design-system'
import SelectRole from '@/src/components/ui/SelectRole'
import { UserRoleEntity } from '@/src/entities/UserRoleEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

// Create a separate dialog component to isolate state
export const AssignRoleDialog = observer(
  ({
    isOpen,
    onClose,
    initialSelectedUsers,
    onAssign,
    userAccountsData,
    isLoading,
    hasError
  }: {
    isOpen: boolean
    onClose: () => void
    initialSelectedUsers: string[]
    onAssign: (roleId: string, users: string[]) => void
    userAccountsData: UserDomain.UserAccount[]
    isLoading: boolean
    hasError?: boolean
  }) => {
    const { t } = useTypedI18n()
    const [selectedUsers, setSelectedUsers] = useState<string[]>([])
    const [selectedRole, setSelectedRole] = useState<string | null>(null)
    const [isAssigning, setIsAssigning] = useState(false)

    // Initialize selected users when dialog opens
    useEffect(() => {
      if (isOpen) {
        setSelectedUsers(initialSelectedUsers)
        setSelectedRole(null)
        setIsAssigning(false) // Reset assigning state when dialog opens
      }
    }, [isOpen, initialSelectedUsers])

    // Reset isAssigning state when an error occurs or loading completes
    useEffect(() => {
      if (hasError || (!isLoading && isAssigning)) {
        setIsAssigning(false)
      }
    }, [hasError, isLoading, isAssigning])

    const handleAssignRole = () => {
      if (!selectedRole || !selectedUsers.length) return

      setIsAssigning(true)

      // Call the parent handler
      onAssign(selectedRole, selectedUsers)
    }

    // Determine if the dialog is in a processing state
    const isProcessing = isAssigning || isLoading

    // Only render the dialog when it's open
    if (!isOpen) return null

    return (
      <Dialog
        className="p-6 border-none"
        style={{ minWidth: '560px', maxWidth: '560px' }}
        isOpen={isOpen}
        isDismissable={!isProcessing}
        closeButton={false}
        modal={true}
        aria-label={t('routes.config.roles.assign.title')}
      >
        <div
          className="mb-8"
          data-testid={
            TestSelectors.pages.RolesRouteSelectors.assignRoleDialog.container
          }
          data-testid-key="dialog-content"
        >
          <div
            className="text-2xl font-semibold -mt-4 mb-4"
            data-testid={
              TestSelectors.pages.RolesRouteSelectors.assignRoleDialog.title
            }
            data-testid-key="title"
          >
            {t('routes.config.roles.assign.title')}
          </div>
          <p
            className="text-sm mb-8"
            data-testid={
              TestSelectors.pages.RolesRouteSelectors.assignRoleDialog
                .description
            }
            data-testid-key="description"
          >
            {t('routes.config.roles.assign.description')}
          </p>
          <div className="flex flex-col gap-6">
            <div>
              <span
                id="user-email-label"
                className="block text-sm mb-2"
                data-testid={
                  TestSelectors.pages.RolesRouteSelectors.assignRoleDialog
                    .emailLabel
                }
                data-testid-key="email-label"
              >
                {t('common.labels.email')}
              </span>
              <div
                data-testid={
                  TestSelectors.pages.RolesRouteSelectors.assignRoleDialog
                    .emailPicker
                }
                data-testid-key="email-picker"
              >
                <BasicPicker
                  className="w-full"
                  options={
                    userAccountsData?.map(account => ({
                      email: account.email
                    })) || []
                  }
                  optionKey="email"
                  optionLabel="email"
                  placeholder={t('routes.config.roles.assign.emailPlaceholder')}
                  selectedIds={selectedUsers}
                  onChange={(selectedItems: Array<{ email: string }>) => {
                    const newSelectedUsers = selectedItems.map(
                      item => item.email
                    )
                    setSelectedUsers(newSelectedUsers)
                  }}
                  aria-label={t('routes.config.roles.assign.emailPlaceholder')}
                  aria-labelledby="user-email-label"
                  isDisabled={isProcessing}
                />
              </div>
            </div>

            <div>
              <div
                data-testid={
                  TestSelectors.pages.RolesRouteSelectors.assignRoleDialog
                    .roleSelect
                }
                data-testid-key="role-select"
              >
                <SelectRole
                  roleId={selectedRole || ''}
                  label={t('common.labels.role')}
                  onSelectionChange={roleId => setSelectedRole(roleId)}
                  placeholder={t('routes.config.roles.assign.rolePlaceholder')}
                  className="w-full"
                  aria-label={t('routes.config.roles.assign.rolePlaceholder')}
                  isDisabled={isProcessing}
                  showDescription
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            isDisabled={isProcessing}
            aria-label={t('common.labels.cancel')}
            testIdKey={
              TestSelectors.pages.RolesRouteSelectors.assignRoleDialog
                .cancelButton
            }
          >
            {t('common.labels.cancel')}
          </Button>
          <Button
            onClick={handleAssignRole}
            isDisabled={
              !selectedRole || selectedUsers.length === 0 || isProcessing
            }
            aria-label={t('routes.config.roles.assign.addToRole.default')}
            testIdKey={
              TestSelectors.pages.RolesRouteSelectors.assignRoleDialog
                .assignButton
            }
          >
            {t(
              `routes.config.roles.assign.addToRole.${UserRoleEntity.ensureUserRole(selectedRole)}`
            )}
          </Button>
        </div>
      </Dialog>
    )
  }
)
