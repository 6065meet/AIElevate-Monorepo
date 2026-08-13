import {
  AlertTriangleIcon,
  LockIcon,
  PlugIcon,
  Undo2Icon,
  UnlockIcon
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useEffect, useId, useRef } from 'react'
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
import type { UpsertDatabaseConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertDatabaseConnectionFormStore'
import {
  getReadOnlyPasswordDisplayValue,
  MASKED_PASSWORD_DISPLAY
} from '../passwordDisplay'
import {
  handleFieldChange,
  handleShowConnectionErrorDetails
} from './UpsertDatabaseConnectionForm.handlers'

const TRANS_BASE =
  'routes.ehrConnection.2.createOrganization.steps.connect' as const

interface UpsertDatabaseConnectionFormProps {
  formStore: UpsertDatabaseConnectionFormStore
  readOnly?: boolean
  /** Display name of the EHR vendor, shown in the connection success alert description */
  vendorName?: string
  /**
   * Slot for the footer area of the form.
   * In edit mode, the parent wrapper injects Save/Cancel buttons here.
   * In create mode, the drawer footer owns navigation, so this is omitted.
   * Rendered only when `readOnly` is false.
   */
  footer?: ReactNode
  /**
   * Slot for action buttons rendered inside the connection-success alert.
   * In create mode, the parent wrapper injects an "Edit" reset button here.
   * In edit mode this is omitted (success is shown in the read-only summary).
   */
  successAlertActions?: ReactNode
}

/**
 * Form component for upserting (creating or updating) database connection details.
 * Mode-agnostic: all behavioral differences (field locking, password requirements,
 * loading state, etc.) are driven by computed properties on the formStore.
 * Callers inject mode-specific UI via the `footer` and `successAlertActions` slots.
 */
export const UpsertDatabaseConnectionForm = observer(
  function UpsertDatabaseConnectionForm({
    formStore,
    readOnly = false,
    vendorName,
    footer,
    successAlertActions
  }: UpsertDatabaseConnectionFormProps) {
    const { t } = useTypedI18n()
    // Technical error details are only shown to admins
    const isAdmin = useIsAdmin()
    const passwordFieldId = useId()
    const viewErrorDetailsButtonRef = useRef<HTMLButtonElement | null>(null)

    // Auto-focus password field after unlocking (edit mode only, driven by store)
    useEffect(() => {
      if (
        formStore.isPasswordFieldUnlocked &&
        formStore.showPasswordLockToggle
      ) {
        // Use setTimeout to allow React to render the change
        setTimeout(() => {
          const passwordField = document.getElementById(passwordFieldId)
          passwordField?.focus()
        }, 0)
      }
    }, [
      formStore.isPasswordFieldUnlocked,
      formStore.showPasswordLockToggle,
      passwordFieldId
    ])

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
        data-component-name="UpsertDatabaseConnectionForm"
        data-file-path={formStore.ui.debugFilePath(import.meta.url)}
      >
        {/* Connection Success Message
            In edit mode: shown in the read-only summary view (after save).
            In create mode: shown in the editing view (before proceeding). */}
        {!(formStore.isEditMode && !readOnly) &&
          formStore.connectionTestSuccess && (
            <Alert
              variant="success"
              className="my-4"
              testIdKey={
                EhrConnectionRouteSelectors.editOrganizationModal.connect
                  .connectionSuccessMessage
              }
            >
              <AlertIcon>
                <PlugIcon size={20} />
              </AlertIcon>
              <AlertContent>
                <AlertHeader>{t(`${TRANS_BASE}.success.title`)}</AlertHeader>
                <AlertDescription>
                  {formStore.ui.tReact(`${TRANS_BASE}.success.description`, {
                    vendor:
                      vendorName ?? t(`${TRANS_BASE}.success.defaultVendor`)
                  })}
                </AlertDescription>
              </AlertContent>
              {successAlertActions}
            </Alert>
          )}

        {/* Connection Error Message */}
        {formStore.connectionTestError && (
          <Alert
            variant="error"
            className="my-4"
            testIdKey={
              EhrConnectionRouteSelectors.editOrganizationModal.connect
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
          {/* Host + port share a custom flex row so we can insert a
              colon separator aligned with the input controls, not the labels.
              the colon uses mb-[1.125rem] to sit centred in the h-9 input zone.
              items-start aligns the inputs to the top so when there are validation
              errors the error message doesn't cause misalignment between the host and port inputs
              the mt-6 on the colon span accounts for the label height to keep it vertically centered with the inputs
               */}
          <div className="flex gap-2 items-start">
            <div className="flex-1 min-w-0">
              <TextField
                label={
                  <TextAndInfoTooltip
                    label={formStore.getFieldLabel('host')}
                    tooltip={t(`${TRANS_BASE}.enterIpTooltip`)}
                  />
                }
                value={formStore.form.getValue('host')}
                onChange={handleFieldChange(formStore, 'host')}
                isDisabled={isFieldDisabled || isFormDisabled}
                isRequired={formStore.form.isRequired('host')}
                isInvalid={formStore.form.isInvalid('host')}
                errorMessage={
                  formStore.form.getErrorMessage('host') ?? undefined
                }
                placeholder={t(`${TRANS_BASE}.enterIp`)}
                testIdKey={
                  EhrConnectionRouteSelectors.editOrganizationModal.connect
                    .domainField
                }
                autoFocus
              />
            </div>
            {!isStaticReadOnly && (
              <span
                className="self-start mt-6 h-9 flex items-center shrink-0 select-none text-sm text-muted-foreground"
                aria-hidden
              >
                :
              </span>
            )}
            <div className="w-24 shrink-0">
              <TextField
                label={formStore.getFieldLabel('port')}
                value={formStore.form.getValue('port')}
                onChange={handleFieldChange(formStore, 'port')}
                isDisabled={isFieldDisabled || isFormDisabled}
                isRequired={formStore.form.isRequired('port')}
                isInvalid={formStore.form.isInvalid('port')}
                errorMessage={
                  formStore.form.getErrorMessage('port') ?? undefined
                }
                type="text"
                placeholder={t(`${TRANS_BASE}.enterPort`)}
                controlProps={{ maxLength: 5 }}
                testIdKey={
                  EhrConnectionRouteSelectors.editOrganizationModal.connect
                    .portField
                }
              />
            </div>
          </div>

          <FormRow>
            <TextField
              label={formStore.getFieldLabel('database')}
              value={formStore.form.getValue('database')}
              onChange={handleFieldChange(formStore, 'database')}
              isDisabled={isFieldDisabled || isFormDisabled}
              isRequired={formStore.form.isRequired('database')}
              isInvalid={formStore.form.isInvalid('database')}
              errorMessage={
                formStore.form.getErrorMessage('database') ?? undefined
              }
              placeholder={t(`${TRANS_BASE}.enterDatabase`)}
              testIdKey={
                EhrConnectionRouteSelectors.editOrganizationModal.connect
                  .databaseField
              }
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
                EhrConnectionRouteSelectors.editOrganizationModal.connect
                  .usernameField
              }
            />
          </FormRow>

          <FormRow>
            <TextField
              label={formStore.getFieldLabel('password')}
              id={passwordFieldId}
              testIdKey={
                EhrConnectionRouteSelectors.editOrganizationModal.connect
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
                    {/* Password visibility toggle — show when field is not locked by toggle */}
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
                    {/* Lock/unlock toggle — only when store says to show it (edit mode) */}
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

          {/* Footer slot — rendered by the parent wrapper when not in read-only mode.
              Edit wrapper: injects Save/Cancel buttons with test-and-save logic.
              Create wrapper: omitted (the drawer footer owns navigation). */}
          {!readOnly && footer}
        </FormContainer>
        {(isTesting || isSaving) && <LoadingSpinner block="parent" />}
      </div>
    )
  }
)
