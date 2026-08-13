import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  BasicSelect,
  Button,
  Dialog,
  ListBoxItem,
  LoadingAnimation,
  TextField
} from '@/service-design-system'
import SelectRole from '@/src/components/ui/SelectRole'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { isValidEmail } from '@/src/libs/helpers/validateEmail'

const normalizeEmail = (email: string): string => email.trim().toLowerCase()

interface UserModalProps {
  editUser: UserDomain.UserAccount | null
  existingEmails: string[]
  bulkEditUsers?: UserDomain.UserAccount[]
  isOpen: boolean
  onClose: () => void
  onUpsertUser: (userData: {
    email: string
    role: string
    active: boolean
  }) => void
  onBulkEditUsers?: (userData: {
    userEmails: string[]
    role: string
    active: boolean
  }) => void
  isLoading?: boolean
  onRemoveUserFromBulkEdit?: (email: string) => void // Callback to remove a user from bulk edit
}

export default function UserModal({
  editUser,
  existingEmails = [],
  bulkEditUsers = [],
  isOpen,
  onClose,
  onUpsertUser,
  isLoading = false,
  onRemoveUserFromBulkEdit,
  onBulkEditUsers
}: UserModalProps) {
  const { t } = useTypedI18n()
  const mode = bulkEditUsers.length > 0 ? 'bulkEdit' : editUser ? 'edit' : 'add'
  const [email, setEmail] = useState('')
  const [emailExists, setEmailExists] = useState(false)
  const [emailInvalid, setEmailInvalid] = useState(false)
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')

  const resetForm = () => {
    setEmail('')
    setRole('')
    setStatus('')
    setEmailExists(false)
    setEmailInvalid(false)
  }

  // Reset form when modal is opened
  useEffect(() => {
    if (isOpen) {
      resetForm()
      if (editUser) {
        setEmail(editUser.email)
        setRole(editUser.roles?.[0] || '')
        setStatus(editUser.active ? 'enabled' : 'disabled')
      } else if (bulkEditUsers.length > 0) {
        // For bulk edit, we don't set the email (it will be multiple)
        // Try to find common values for role and status
        const roles = new Set(bulkEditUsers.map(user => user.roles?.[0] || ''))
        const statuses = new Set(
          bulkEditUsers.map(user => (user.active ? 'enabled' : 'disabled'))
        )

        // Only set the field value if all users have the same value
        setRole(roles.size === 1 ? Array.from(roles)[0] : '')
        setStatus(statuses.size === 1 ? Array.from(statuses)[0] : '')
      }
    }
  }, [isOpen, editUser, bulkEditUsers])

  // Validate email on blur only
  const validateEmail = () => {
    if (mode === 'add' && email) {
      setEmailInvalid(!isValidEmail(email))
      setEmailExists(
        existingEmails.map(normalizeEmail).includes(normalizeEmail(email))
      )
    }
  }

  const handleSubmit = () => {
    if (mode === 'bulkEdit' && onBulkEditUsers) {
      // For bulk edit, collect all emails and call onBulkEditUsers
      const userEmails = bulkEditUsers.map(user => user.email)
      onBulkEditUsers({
        userEmails,
        role,
        active: status === 'enabled'
      })
      return
    }

    // For add/edit modes, use the standard onUpsertUser callback
    onUpsertUser({
      email,
      role,
      active: status === 'enabled'
    })
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleRemoveUser = (email: string) => {
    if (onRemoveUserFromBulkEdit) {
      onRemoveUserFromBulkEdit(email)
    }
  }

  return (
    <Dialog
      className="w-[560px] p-6 border-none"
      isOpen={isOpen}
      isDismissable={false}
      closeButton={false}
      modal={true}
      aria-label={t(`routes.config.accounts.userModal.${mode}.title`)}
      onOpenChange={open => {
        if (!open) handleClose()
      }}
      testIdKey={TestSelectors.pages.AccountsRouteSelectors.userModal.container}
    >
      {isLoading && <LoadingAnimation block="parent" />}
      <div className="flex flex-col gap-6 relative">
        <div
          className="text-2xl font-semibold -mt-4"
          data-testid={
            TestSelectors.pages.AccountsRouteSelectors.userModal.title
          }
        >
          {t(`routes.config.accounts.userModal.${mode}.title`)}
        </div>
        <div
          className="text-sm"
          data-testid={
            TestSelectors.pages.AccountsRouteSelectors.userModal.description
          }
          data-testid-key={`${TestSelectors.pages.AccountsRouteSelectors.userModal.description}--${mode}`}
        >
          {t(`routes.config.accounts.userModal.${mode}.description`)}
        </div>

        {/* Bulk Edit User List Accordion */}
        {mode === 'bulkEdit' && bulkEditUsers.length > 0 && (
          <Accordion
            type="single"
            collapsible
            className="w-full"
            testIdKey="user-modal-bulk-edit-accordion"
          >
            <AccordionItem value="users-list" testIdKey="users-list-item">
              <AccordionTrigger testIdKey="users-list-trigger">
                {t('routes.config.accounts.userModal.bulkEdit.usersSelected', {
                  count: bulkEditUsers.length
                })}
              </AccordionTrigger>
              <AccordionContent testIdKey="users-list-content">
                <div className="max-h-[180px] screen:overflow-y-auto">
                  {bulkEditUsers.map(user => (
                    <div
                      key={user.email}
                      className="flex justify-between items-center py-1 px-1 border-b border-gray-300 dark:border-gray-700"
                      data-testid={
                        TestSelectors.pages.AccountsRouteSelectors.userModal
                          .bulkEmailItem
                      }
                      data-testid-key={user.email}
                    >
                      <span
                        className="truncate flex-1"
                        data-testid={
                          TestSelectors.pages.AccountsRouteSelectors.userModal
                            .bulkEmailItemLabel
                        }
                        data-testid-key={user.email}
                      >
                        {user.email}
                      </span>
                      <Button
                        variant="ghost"
                        iconAfter={<StandardIcon type="close" />}
                        size="icon"
                        onClick={() => handleRemoveUser(user.email)}
                        aria-label={t('common.removeUser')}
                        testIdKey={`remove-user-button--${user.email}`}
                      />
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}

        <div className="flex flex-col gap-4">
          {/* Email Input - only for Add/Edit modes */}
          {mode !== 'bulkEdit' && (
            <div className="flex flex-col gap-2">
              <TextField
                autoFocus
                id="email"
                label={t('common.labels.email')}
                type="email"
                value={email}
                onChange={value => setEmail(String(value))}
                onBlur={validateEmail}
                placeholder={t(
                  'routes.config.accounts.userModal.emailPlaceholder'
                )}
                isDisabled={mode !== 'add' || isLoading}
                isInvalid={emailExists || emailInvalid}
                errorMessage={
                  emailExists
                    ? t('routes.config.accounts.userModal.emailExists')
                    : emailInvalid
                      ? t('routes.config.accounts.userModal.invalidEmail')
                      : undefined
                }
                autoComplete="off"
                testIdKey={
                  TestSelectors.pages.AccountsRouteSelectors.userModal
                    .emailInput
                }
              />
            </div>
          )}

          {/* Role Dropdown - replaced with SelectRole component */}
          <div className="flex flex-col gap-2">
            <SelectRole
              roleId={role}
              label={t('common.labels.role')}
              placeholder={t(
                'routes.config.accounts.userModal.rolePlaceholder'
              )}
              onSelectionChange={setRole}
              isDisabled={isLoading}
              showDescription
              testIdKey={
                TestSelectors.pages.AccountsRouteSelectors.userModal.roleSelect
              }
            />
          </div>

          {/* Status Dropdown */}
          <div className="flex flex-col gap-2">
            <BasicSelect
              label={t('common.status.title')}
              selectedKey={status}
              onSelectionChange={value => setStatus(String(value))}
              placeholder={t('common.status.placeholder')}
              aria-label={t('common.status.placeholder')}
              isDisabled={isLoading}
              testIdKey={
                TestSelectors.pages.AccountsRouteSelectors.userModal
                  .statusToggle
              }
            >
              <ListBoxItem id="enabled" textValue={t('common.status.enabled')}>
                <div className="flex items-center gap-2">
                  <span className="inline-block w-4 h-4 bg-green-500 rounded-full" />
                  {t('common.status.enabled')}
                </div>
              </ListBoxItem>
              <ListBoxItem
                id="disabled"
                textValue={t('common.status.disabled')}
              >
                <div className="flex items-center gap-2">
                  <span className="inline-block w-4 h-4 bg-neutral-300 rounded-full" />
                  {t('common.status.disabled')}
                </div>
              </ListBoxItem>
            </BasicSelect>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={handleClose}
            aria-label={t('common.labels.cancel')}
            isDisabled={isLoading}
            testIdKey={
              TestSelectors.pages.AccountsRouteSelectors.userModal.cancelButton
            }
          >
            {t('common.labels.cancel')}
          </Button>
          <Button
            onClick={handleSubmit}
            isDisabled={
              (mode !== 'bulkEdit' && !email) ||
              emailExists ||
              emailInvalid ||
              !role ||
              !status ||
              isLoading
            }
            testIdKey={
              TestSelectors.pages.AccountsRouteSelectors.userModal.submitButton
            }
          >
            {mode === 'add'
              ? t('routes.config.accounts.addUser')
              : t('routes.config.accounts.userModal.saveChanges')}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
