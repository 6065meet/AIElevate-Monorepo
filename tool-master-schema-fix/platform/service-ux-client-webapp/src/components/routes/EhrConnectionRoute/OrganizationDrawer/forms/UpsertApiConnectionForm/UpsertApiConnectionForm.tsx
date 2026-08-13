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
  Paragraph,
  TextField
} from '@/service-design-system'
import { TextAndInfoTooltip } from '@/src/components/common'
import ContactSupportLink from '@/src/components/ui/ContactSupportLink'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useIsAdmin } from '@/src/hooks/useIsAdmin'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { UpsertApiConnectionFormStore } from '@/src/stores/EhrConnectionStore/UpsertApiConnectionFormStore'
import {
  getReadOnlyPasswordDisplayValue,
  MASKED_PASSWORD_DISPLAY
} from '../passwordDisplay'
import { ApiConnectionTextField } from './ApiConnectionTextField'
import {
  handleApiFieldChange,
  handleShowApiConnectionErrorDetails
} from './UpsertApiConnectionForm.handlers'

const TRANS_BASE =
  'routes.ehrConnection.2.createOrganization.steps.apiConnect' as const

/**
 * Vendor-specific field help (base URL example, credential tooltips) lives
 * under `vendors.<ehr_vendor_id>`; vendors without an entry fall back to the
 * base (Athena-worded) keys, matching the default API connection behavior.
 */
const TRANS_PARAGON_FIELDS = `${TRANS_BASE}.vendors.paragon` as const

const SELECTORS = EhrConnectionRouteSelectors.editOrganizationModal.apiConnect

interface UpsertApiConnectionFormProps {
  formStore: UpsertApiConnectionFormStore
  readOnly?: boolean
  /** Display name of the EHR vendor, shown in the connection success alert description */
  vendorName?: string
  /** Vendor id of the organization; selects vendor-specific field help text */
  ehrVendorId?: string
  /**
   * Slot for action buttons inside the connection-success alert.
   * In create mode the parent wrapper injects an "Edit" reset button here.
   */
  successAlertActions?: ReactNode
}

/**
 * Form component for upserting Athena REST API connection details.
 *
 * Fields: Base URL, Client ID, and Client Secret (OAuth2 client credentials).
 * Mode-agnostic: all behavioral differences are driven by computed properties
 * on the formStore. Callers inject mode-specific UI via `successAlertActions`.
 *
 * The Client Secret field mirrors the SQL password pattern: lock/unlock in
 * edit mode, visibility toggle in create mode. Client ID, like a username,
 * is not a secret — always plain, editable, and unmasked.
 */
export const UpsertApiConnectionForm = observer(
  function UpsertApiConnectionForm({
    formStore,
    readOnly = false,
    vendorName,
    ehrVendorId,
    successAlertActions
  }: UpsertApiConnectionFormProps) {
    const { t } = useTypedI18n()
    // Technical error details are only shown to admins
    const isAdmin = useIsAdmin()
    const fieldsTransBase =
      ehrVendorId?.trim().toLowerCase() === 'paragon'
        ? TRANS_PARAGON_FIELDS
        : TRANS_BASE
    const clientSecretFieldId = useId()
    const viewErrorDetailsButtonRef = useRef<HTMLButtonElement | null>(null)

    // Auto-focus client secret field after unlocking (edit mode only)
    useEffect(() => {
      if (
        formStore.isClientSecretFieldUnlocked &&
        formStore.showClientSecretLockToggle
      ) {
        // Allow React to render the change before focusing
        const id = setTimeout(() => {
          document.getElementById(clientSecretFieldId)?.focus()
        }, 0)
        return () => clearTimeout(id)
      }
    }, [
      formStore.isClientSecretFieldUnlocked,
      formStore.showClientSecretLockToggle,
      clientSecretFieldId
    ])

    // Auto-focus the View Error Details button when a connection test error appears
    useEffect(() => {
      if (!readOnly && formStore.connectionTestError) {
        const id = setTimeout(() => {
          viewErrorDetailsButtonRef.current?.focus()
        }, 0)
        return () => clearTimeout(id)
      }
    }, [formStore.connectionTestError, readOnly])

    const isSaving = formStore.saver.isLoading
    const isTesting = formStore.tester.isLoading
    const isStaticReadOnly = readOnly || formStore.areFieldsLocked
    // Test & Save is a two-step flow (test then save). Keep fields disabled and
    // the blocking overlay up across BOTH steps so the loading state doesn't
    // clear between the test finishing and the save completing (mirrors SQL).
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
        data-component-name="UpsertApiConnectionForm"
        data-file-path={formStore.ui.debugFilePath(import.meta.url)}
      >
        {/* Connection Success Alert */}
        {!(formStore.isEditMode && !readOnly) &&
          formStore.connectionTestSuccess && (
            <Alert
              variant="success"
              className="my-4"
              testIdKey={SELECTORS.connectionSuccessMessage}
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

        {/* Connection Error Alert */}
        {formStore.connectionTestError && (
          <Alert
            variant="error"
            className="my-4"
            testIdKey={SELECTORS.connectionErrorMessage}
          >
            <AlertIcon>
              <AlertTriangleIcon size={20} />
            </AlertIcon>
            <AlertContent>
              <AlertHeader>{t(`${TRANS_BASE}.failure.title`)}</AlertHeader>
              <AlertDescription>
                <Paragraph>{t(`${TRANS_BASE}.failure.description`)}</Paragraph>
                <div className="flex items-center justify-between gap-4">
                  <Button
                    ref={viewErrorDetailsButtonRef}
                    variant="link"
                    subVariant="destructive"
                    className="p-0"
                    onPress={handleShowApiConnectionErrorDetails(formStore)}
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
          <ApiConnectionTextField
            formStore={formStore}
            field="baseUrl"
            tooltip={`${fieldsTransBase}.baseUrlTooltip`}
            placeholder={`${fieldsTransBase}.enterBaseUrl`}
            testIdKey={SELECTORS.baseUrlField}
            isDisabled={isFieldDisabled || isFormDisabled}
            // Widen beyond the default max-w-sm so the example base URL stays
            // on one line (global break-words still guards overflow).
            infoTooltipContentClassName="max-w-md"
            autoFocus
          />

          <ApiConnectionTextField
            formStore={formStore}
            field="clientId"
            tooltip={`${fieldsTransBase}.clientIdTooltip`}
            placeholder={`${TRANS_BASE}.enterClientId`}
            testIdKey={SELECTORS.clientIdField}
            isDisabled={isFieldDisabled || isFormDisabled}
          />

          <FormRow>
            <TextField
              label={
                <TextAndInfoTooltip
                  label={formStore.getFieldLabel('clientSecret')}
                  tooltip={t(`${fieldsTransBase}.clientSecretTooltip`)}
                />
              }
              id={clientSecretFieldId}
              testIdKey={SELECTORS.clientSecretField}
              type={
                formStore.showClientSecretLockToggle &&
                !formStore.isClientSecretFieldUnlocked
                  ? 'text'
                  : formStore.isClientSecretVisible
                    ? 'text'
                    : 'password'
              }
              icon={null}
              value={
                formStore.showClientSecretLockToggle &&
                !formStore.isClientSecretFieldUnlocked
                  ? MASKED_PASSWORD_DISPLAY
                  : (formStore.form.getValue('clientSecret') ?? '')
              }
              readOnlyDisplayValue={getReadOnlyPasswordDisplayValue}
              onChange={handleApiFieldChange(formStore, 'clientSecret')}
              isDisabled={
                isFieldDisabled ||
                (formStore.showClientSecretLockToggle &&
                  !formStore.isClientSecretFieldUnlocked) ||
                isFormDisabled
              }
              isRequired={formStore.isClientSecretRequired}
              isInvalid={formStore.form.isInvalid('clientSecret')}
              errorMessage={
                formStore.form.getErrorMessage('clientSecret') ?? undefined
              }
              placeholder={
                formStore.showClientSecretLockToggle &&
                !formStore.isClientSecretFieldUnlocked
                  ? t('common.labels.passwordUnchanged')
                  : t(`${TRANS_BASE}.enterClientSecret`)
              }
              itemsEnd={
                !formStore.connectionTestSuccess ? (
                  <div className="flex gap-1">
                    {/* Visibility toggle — show when not locked by toggle */}
                    {(!formStore.showClientSecretLockToggle ||
                      formStore.isClientSecretFieldUnlocked) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        iconBefore={
                          <StandardIcon
                            type={
                              formStore.isClientSecretVisible
                                ? 'hidePassword'
                                : 'showPassword'
                            }
                          />
                        }
                        onPress={() => formStore.toggleClientSecretVisibility()}
                        isDisabled={isFormDisabled}
                        testIdKey={SELECTORS.clientSecretVisibilityToggle}
                        aria-label={
                          formStore.isClientSecretVisible
                            ? t('common.labels.hidePassword')
                            : t('common.labels.showPassword')
                        }
                      />
                    )}
                    {/* Lock/unlock toggle — only in edit mode */}
                    {formStore.showClientSecretLockToggle &&
                      (!formStore.isClientSecretFieldUnlocked ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          iconBefore={<UnlockIcon size={16} />}
                          onPress={() => formStore.unlockClientSecretField()}
                          isDisabled={isFormDisabled || isTesting}
                          testIdKey={SELECTORS.clientSecretLockToggle}
                          aria-label={`${t('common.labels.edit')} ${t('common.labels.clientSecret')}`}
                        />
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          iconBefore={
                            formStore.form.getValue('clientSecret') ? (
                              <Undo2Icon size={16} />
                            ) : (
                              <LockIcon size={16} />
                            )
                          }
                          onPress={() => formStore.lockClientSecretField()}
                          isDisabled={isFormDisabled}
                          testIdKey={SELECTORS.clientSecretLockToggle}
                          aria-label={`${t('common.labels.cancel')} ${t('common.labels.clientSecret')} ${t('common.labels.edit')}`}
                        />
                      ))}
                  </div>
                ) : undefined
              }
            />
          </FormRow>
        </FormContainer>

        {(isTesting || isSaving) && <LoadingSpinner block="parent" />}
      </div>
    )
  }
)
