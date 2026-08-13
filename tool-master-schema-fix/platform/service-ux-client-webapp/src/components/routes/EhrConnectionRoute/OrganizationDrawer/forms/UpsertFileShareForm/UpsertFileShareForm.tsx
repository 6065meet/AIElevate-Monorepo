import {
  AlertTriangleIcon,
  LockIcon,
  PlugIcon,
  Undo2Icon,
  UnlockIcon
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertHeader,
  AlertIcon,
  Button,
  DefaultError,
  FormContainer,
  FormRow,
  LoadingSpinner,
  TextField
} from '@/service-design-system'
import { TextAndInfoTooltip } from '@/src/components/common'
import ContactSupportLink from '@/src/components/ui/ContactSupportLink'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { UpsertFileShareFormStore } from '@/src/stores/EhrConnectionStore/UpsertFileShareFormStore'
import {
  getReadOnlyPasswordDisplayValue,
  MASKED_PASSWORD_DISPLAY
} from '../passwordDisplay'
import {
  handleFieldChange,
  handleShowConnectionErrorDetails
} from './UpsertFileShareForm.handlers'

const TRANS_BASE =
  'routes.ehrConnection.2.createOrganization.steps.file-share' as const

interface UpsertFileShareFormProps {
  formStore: UpsertFileShareFormStore
  readOnly?: boolean
  /**
   * Slot rendered inside the success alert (e.g. an Edit button in create mode).
   * Suppressed when `readOnly` is true or when not provided.
   */
  successAlertActions?: ReactNode
  /**
   * Slot rendered below the form fields in place of the built-in edit buttons.
   * Only rendered when the form is not in readOnly mode.
   * Mode-specific wrappers (EditFileShareForm / CreateFileShareForm) own the buttons and pass them here.
   */
  footer?: ReactNode
}

/**
 * Mode-agnostic form component for upserting (creating or updating) SMB file share
 * connection details.
 *
 * All mode-specific UI behavior (field locking, password toggle, loading state, etc.)
 * is driven by computed properties on `formStore`. This component never inspects
 * context or mode directly.
 *
 * Wrappers (`EditFileShareForm`, `CreateFileShareForm`) resolve the formStore from
 * their respective contexts and inject the `footer` / `successAlertActions` slots.
 */
export const UpsertFileShareForm = observer(function UpsertFileShareForm({
  formStore,
  readOnly = false,
  successAlertActions,
  footer
}: UpsertFileShareFormProps) {
  const { t } = useTypedI18n()
  // Technical error details are only shown to admins
  const isAdmin = useIsAdmin()
  const passwordFieldId = useId()
  const viewErrorDetailsButtonRef = useRef<HTMLButtonElement | null>(null)

  // Auto-focus password field after unlocking (edit mode only)
  useEffect(() => {
    if (formStore.isPasswordFieldUnlocked && formStore.isEditMode) {
      setTimeout(() => {
        const passwordField = document.getElementById(passwordFieldId)
        passwordField?.focus()
      }, 0)
    }
  }, [formStore.isPasswordFieldUnlocked, formStore.isEditMode, passwordFieldId])

  // Auto-focus the View Error Details action when a connection test error appears
  useEffect(() => {
    if (!readOnly && formStore.connectionTestError) {
      setTimeout(() => {
        viewErrorDetailsButtonRef.current?.focus()
      }, 0)
    }
  }, [formStore.connectionTestError, readOnly])

  const isSaving = formStore.saver.isLoading
  const isTesting = formStore.tester.isLoading
  const isStaticReadOnly = readOnly || formStore.areFieldsLocked

  // Save/test should temporarily disable controls, but the post-test locked
  // state must render as static read-only instead of disabled inputs.
  const isFieldDisabled = isSaving || isTesting

  const isFormLoading = formStore.isFormLoading
  const isFormDisabled = isFormLoading || isSaving || isTesting

  if (formStore.loader.isError) {
    return (
      <DefaultError
        error={formStore.loader.error ?? new Error('Unknown Form load error')}
        showDetails={isAdmin}
      />
    )
  }

  return (
    <div
      data-component-name="UpsertFileShareForm"
      data-file-path={formStore.ui.debugFilePath(import.meta.url)}
    >
      {/* Connection Success Message */}
      {!(formStore.isEditMode && !readOnly) &&
        formStore.connectionTestSuccess && (
          <Alert
            variant="success"
            className="my-4"
            testIdKey={
              EhrConnectionRouteSelectors.editOrganizationModal.fileShare
                .connectionSuccessMessage
            }
          >
            <AlertIcon>
              <PlugIcon size={20} />
            </AlertIcon>
            <AlertContent>
              <AlertHeader>{t(`${TRANS_BASE}.success.title`)}</AlertHeader>
              <AlertDescription>
                {t(`${TRANS_BASE}.success.description`)}
              </AlertDescription>
            </AlertContent>
            {!readOnly && successAlertActions}
          </Alert>
        )}

      {/* Connection Error Message */}
      {formStore.connectionTestError && (
        <Alert
          variant="error"
          className="my-4"
          testIdKey={
            EhrConnectionRouteSelectors.editOrganizationModal.fileShare
              .connectionErrorMessage
          }
        >
          <AlertIcon>
            <AlertTriangleIcon size={20} />
          </AlertIcon>
          <AlertContent>
            <AlertHeader>{t(`${TRANS_BASE}.failure.title`)}</AlertHeader>
            <AlertDescription>
              <p>{t(`${TRANS_BASE}.failure.description`)}</p>
              <div className="flex items-center justify-between gap-4">
                <Button
                  ref={viewErrorDetailsButtonRef}
                  variant="link"
                  subVariant="destructive"
                  className="p-0"
                  onPress={handleShowConnectionErrorDetails(formStore)}
                >
                  {t(
                    'routes.config.datastoreConnection.form.connectionError.viewErrorDetails'
                  )}
                </Button>
                <ContactSupportLink />
              </div>
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      <FormContainer
        id={formStore.form.validationScopeId}
        isReadOnly={isStaticReadOnly}
        readOnlyMode={isStaticReadOnly ? 'static' : undefined}
        isDisabled={isFormDisabled}
        isLoading={isFormLoading}
      >
        <FormRow>
          <TextField
            label={
              <TextAndInfoTooltip
                label={formStore.getFieldLabel('smbPath')}
                tooltip={t(`${TRANS_BASE}.enterSmbPathTooltip`)}
              />
            }
            value={formStore.form.getValue('smbPath')}
            onChange={handleFieldChange(formStore, 'smbPath')}
            isDisabled={isFieldDisabled || isFormDisabled}
            isRequired={formStore.form.isRequired('smbPath')}
            isInvalid={formStore.form.isInvalid('smbPath')}
            errorMessage={
              formStore.form.getErrorMessage('smbPath') ?? undefined
            }
            placeholder={t(`${TRANS_BASE}.enterSmbPath`)}
            testIdKey={
              EhrConnectionRouteSelectors.editOrganizationModal.fileShare
                .smbPathField
            }
            autoFocus
          />
        </FormRow>

        <FormRow>
          <TextField
            label={formStore.getFieldLabel('username')}
            value={formStore.form.getValue('username')}
            onChange={handleFieldChange(formStore, 'username')}
            isDisabled={isFieldDisabled || isFormDisabled}
            isRequired={formStore.form.isRequired('username')}
            isInvalid={formStore.form.isInvalid('username')}
            errorMessage={
              formStore.form.getErrorMessage('username') ?? undefined
            }
            placeholder={t(`${TRANS_BASE}.enterUsername`)}
            testIdKey={
              EhrConnectionRouteSelectors.editOrganizationModal.fileShare
                .usernameField
            }
          />
        </FormRow>

        <FormRow>
          <TextField
            label={formStore.getFieldLabel('password')}
            id={passwordFieldId}
            testIdKey={
              EhrConnectionRouteSelectors.editOrganizationModal.fileShare
                .passwordField
            }
            type={
              isStaticReadOnly && formStore.isConnectionMissing
                ? 'text'
                : formStore.showPasswordLockToggle &&
                    !formStore.isPasswordFieldUnlocked
                  ? 'text'
                  : formStore.isPasswordVisible
                    ? 'text'
                    : 'password'
            }
            icon={null}
            value={
              isStaticReadOnly && formStore.isConnectionMissing
                ? ''
                : formStore.showPasswordLockToggle &&
                    !formStore.isPasswordFieldUnlocked
                  ? MASKED_PASSWORD_DISPLAY
                  : (formStore.form.getValue('password') ?? '')
            }
            readOnlyDisplayValue={getReadOnlyPasswordDisplayValue}
            onChange={handleFieldChange(formStore, 'password')}
            isDisabled={
              isFieldDisabled ||
              (formStore.showPasswordLockToggle &&
                !formStore.isPasswordFieldUnlocked) ||
              isFormDisabled
            }
            isRequired={formStore.isPasswordRequired}
            isInvalid={formStore.form.isInvalid('password')}
            errorMessage={
              formStore.form.getErrorMessage('password') ?? undefined
            }
            placeholder={
              formStore.showPasswordLockToggle &&
              !formStore.isPasswordFieldUnlocked
                ? t('common.labels.passwordUnchanged')
                : t(`${TRANS_BASE}.enterPassword`)
            }
            itemsEnd={
              !formStore.connectionTestSuccess ? (
                <div className="flex gap-1">
                  {/* Password visibility toggle - show when field is editable */}
                  {(!formStore.showPasswordLockToggle ||
                    formStore.isPasswordFieldUnlocked) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      iconBefore={
                        <StandardIcon
                          type={
                            formStore.isPasswordVisible
                              ? 'hidePassword'
                              : 'showPassword'
                          }
                        />
                      }
                      onPress={() => formStore.togglePasswordVisibility()}
                      isDisabled={isFormDisabled}
                      aria-label={
                        formStore.isPasswordVisible
                          ? t('common.labels.hidePassword')
                          : t('common.labels.showPassword')
                      }
                    />
                  )}

                  {/* Lock/unlock toggle - only in edit mode */}
                  {formStore.showPasswordLockToggle &&
                    (!formStore.isPasswordFieldUnlocked ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        iconBefore={<UnlockIcon size={16} />}
                        onPress={() => formStore.unlockPasswordField()}
                        isDisabled={isFormDisabled || isSaving || isTesting}
                        aria-label={`${t('common.labels.edit')} ${t('common.labels.password')}`}
                      />
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        iconBefore={
                          formStore.form.getValue('password') ? (
                            <Undo2Icon size={16} />
                          ) : (
                            <LockIcon size={16} />
                          )
                        }
                        onPress={() => formStore.lockPasswordField()}
                        isDisabled={isFormDisabled}
                        aria-label={`${t('common.labels.cancel')} ${t('common.labels.password')} ${t('common.labels.edit')}`}
                      />
                    ))}
                </div>
              ) : undefined
            }
          />
        </FormRow>

        {!readOnly && footer}
      </FormContainer>

      {(isTesting || isSaving) && <LoadingSpinner block="parent" />}
    </div>
  )
})
