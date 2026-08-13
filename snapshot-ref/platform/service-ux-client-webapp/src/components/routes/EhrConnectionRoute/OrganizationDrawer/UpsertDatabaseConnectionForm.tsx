import { useParams } from '@tanstack/react-router'
import {
  AlertTriangleIcon,
  LockIcon,
  PlugIcon,
  Undo2Icon,
  UnlockIcon
} from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useId } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertContent,
  AlertDescription,
  AlertHeader,
  AlertIcon,
  Button,
  FormButtonRow,
  FormContainer,
  FormRow,
  TextField
} from '@/service-design-system'
import ContactSupportLink from '@/src/components/ui/ContactSupportLink'
import { DefaultError } from '@/src/components/ui/LoaderDefaults/DefaultError'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { Route as EditRoute } from '@/src/routes/ehr-connection/organization/$organizationId/edit/route'
import { useCreateOrganizationDrawerContext } from '../CreateOrganizationDrawer/CreateOrganizationDrawerLayout'
import { useOrganizationDrawerContext } from './OrganizationDrawerContext'
import {
  handleCancelEdit,
  handleFieldChange,
  handleTestAndSave
} from './UpsertDatabaseConnectionForm.handlers'

interface UpsertDatabaseConnectionFormProps {
  readOnly?: boolean
}

/**
 * Form component for upserting (creating or updating) database connection details
 */
export const UpsertDatabaseConnectionForm = observer(
  function UpsertDatabaseConnectionForm({
    readOnly = false
  }: UpsertDatabaseConnectionFormProps) {
    const { t } = useTypedI18n()
    const formId = useId()
    const passwordFieldId = useId()
    const navigate = EditRoute.useNavigate()

    // Try to get context from either edit or create drawer
    const editDrawerContext = useOrganizationDrawerContext()
    const createDrawerContext = useCreateOrganizationDrawerContext()

    // Determine mode based on context
    const mode = editDrawerContext ? 'edit' : 'create'

    // Get organizationId - from store if in edit drawer context, otherwise from params
    const { organizationId: paramOrgId } = useParams({ strict: false })
    const organizationId =
      editDrawerContext?.editOrganizationStore?.organizationEntity?.id ??
      paramOrgId

    // Get organization - from edit store if in edit drawer context
    const organization =
      editDrawerContext?.editOrganizationStore?.organizationEntity

    // Get form store - from appropriate context
    const formStore =
      editDrawerContext?.editOrganizationStore?.databaseFormStore ??
      createDrawerContext?.createOrganizationStore?.databaseFormStore

    // Reset validation errors when the form loads to avoid showing stale errors
    useEffect(() => {
      if (formStore) {
        formStore.form.clearAllErrors()
      }
    }, [])

    // Initialize form store when organization data is available
    // Skip re-initialization if already initialized with unsaved changes to avoid
    // overwriting pending edits when a sibling form's save triggers a refetch
    useEffect(() => {
      if (formStore && organization && organizationId) {
        if (formStore.isInitialized && formStore.hasChanges) {
          return
        }
        const config = organization.organizationEntity.connectionConfig
        formStore.initializeFromConnectionConfig(organizationId, config || {})
      }
    }, [formStore, organization, organizationId])

    // Auto-focus password field after unlocking
    useEffect(() => {
      if (formStore?.isPasswordFieldUnlocked && mode === 'edit') {
        // Use setTimeout to allow React to render the change
        setTimeout(() => {
          const passwordField = document.getElementById(passwordFieldId)
          passwordField?.focus()
        }, 0)
      }
    }, [formStore?.isPasswordFieldUnlocked, passwordFieldId, mode])

    // During hot reload, context may be temporarily unavailable
    if (!formStore) {
      return null
    }

    const isSaving = formStore.saver.isLoading
    const isTesting = formStore.tester.isLoading

    // Lock fields after successful connection test (create mode only;
    // in edit mode the test+save happens atomically so fields stay editable)
    const isFieldLocked = mode === 'create' && formStore.connectionTestSuccess

    // Fields are disabled if loading, readOnly, testing, or locked after successful test
    const isFieldDisabled = isSaving || isTesting || isFieldLocked

    // Show loading when actively loading or when form hasn't been initialized yet
    // Note: we intentionally omit !organization / !organizationId here - the store's
    // isInitialized flag is the source of truth. Checking !organization causes the form
    // to get stuck in loading when organizationEntity is transiently undefined (e.g. HMR).
    const isFormLoading =
      mode === 'edit'
        ? formStore.loader.isLoading || !formStore.isInitialized
        : false
    const isFormDisabled = isFormLoading || isSaving || isTesting

    if (formStore.loader.isError) {
      return (
        <DefaultError
          error={formStore.loader.error ?? new Error('Unknown Form load error')}
        />
      )
    }
    return (
      <div>
        {/* Connection Success Message - only relevant in create mode's two-step flow */}
        {!readOnly && mode === 'create' && formStore.connectionTestSuccess && (
          <Alert variant="success">
            <AlertIcon>
              <PlugIcon size={20} />
            </AlertIcon>
            <AlertContent>
              <AlertHeader>
                {t(
                  'routes.ehrConnection.createOrganization.steps.connect.success.title'
                )}
              </AlertHeader>
              <AlertDescription>
                {t(
                  'routes.ehrConnection.createOrganization.steps.connect.success.description',
                  {
                    vendor:
                      organization?.organizationEntity?.ehrVendorName ??
                      t(
                        'routes.ehrConnection.createOrganization.steps.connect.success.defaultVendor'
                      )
                  }
                )}
              </AlertDescription>
            </AlertContent>
            {/* Edit button to unlock fields */}
            <Button
              variant="outline"
              size="sm"
              onPress={() => formStore.resetConnectionTest()}
            >
              {t('common.labels.edit')}
            </Button>
          </Alert>
        )}

        {/* Connection Error Message */}
        {!readOnly && formStore.connectionTestError && (
          <>
            <Alert variant="error">
              <AlertIcon>
                <AlertTriangleIcon size={20} />
              </AlertIcon>
              <AlertContent>
                <AlertHeader>
                  {t(
                    'routes.ehrConnection.createOrganization.steps.connect.failure.title'
                  )}
                </AlertHeader>
                <AlertDescription>
                  <p>
                    {t(
                      'routes.ehrConnection.createOrganization.steps.connect.failure.description'
                    )}
                  </p>
                  <p>
                    <ContactSupportLink />
                  </p>
                </AlertDescription>
              </AlertContent>
            </Alert>

            {formStore.connectionTestErrorMessage && (
              <Accordion type="single" collapsible>
                <AccordionItem
                  value="error-details"
                  className="bg-neutral-100 dark:bg-neutral-800 border-0"
                >
                  <AccordionTrigger className="text-sm font-semibold hover:no-underline">
                    {t('common.labels.errorDetails')}
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="opacity-80">
                      {formStore.connectionTestErrorMessage}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}
          </>
        )}

        <FormContainer
          id={formId}
          isReadOnly={readOnly}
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
                label={formStore.getFieldLabel('host')}
                value={formStore.form.getValue('host')}
                onChange={handleFieldChange(formStore, 'host')}
                isDisabled={isFieldDisabled || isFormDisabled}
                isRequired={formStore.form.isRequired('host')}
                isInvalid={formStore.form.isInvalid('host')}
                errorMessage={
                  formStore.form.getErrorMessage('host') ?? undefined
                }
                placeholder={t(
                  'routes.ehrConnection.createOrganization.steps.connect.enterIp'
                )}
                autoFocus
              />
            </div>
            {!readOnly && (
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
                controlProps={{ maxLength: 5 }}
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
              placeholder={t(
                'routes.ehrConnection.createOrganization.steps.connect.enterDatabase'
              )}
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
              placeholder={t(
                'routes.ehrConnection.createOrganization.steps.connect.enterUsername'
              )}
            />
          </FormRow>

          <FormRow>
            <TextField
              label={formStore.getFieldLabel('password')}
              id={passwordFieldId}
              type={
                mode === 'edit' && !formStore.isPasswordFieldUnlocked
                  ? 'text'
                  : formStore.isPasswordVisible
                    ? 'text'
                    : 'password'
              }
              icon={null}
              value={
                mode === 'edit' && !formStore.isPasswordFieldUnlocked
                  ? '••••••••'
                  : (formStore.form.getValue('password') ?? '')
              }
              readOnlyDisplayValue={val => (val ? '••••••••' : undefined)}
              onChange={handleFieldChange(formStore, 'password')}
              isDisabled={
                isFieldDisabled ||
                (mode === 'edit' && !formStore.isPasswordFieldUnlocked) ||
                isFormDisabled
              }
              isRequired={
                mode === 'create' ||
                (mode === 'edit' && formStore.isPasswordFieldUnlocked)
              }
              isInvalid={formStore.form.isInvalid('password')}
              errorMessage={
                formStore.form.getErrorMessage('password') ?? undefined
              }
              placeholder={
                mode === 'edit' && !formStore.isPasswordFieldUnlocked
                  ? t('common.labels.passwordUnchanged')
                  : t(
                      'routes.ehrConnection.createOrganization.steps.connect.enterPassword'
                    )
              }
              itemsEnd={
                !formStore.connectionTestSuccess ? (
                  <div className="flex gap-1">
                    {/* Password visibility toggle - show when field is editable */}
                    {(mode === 'create' ||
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
                    {mode === 'edit' &&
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

          {/* Save/Cancel buttons - only show in edit mode */}
          {mode === 'edit' && !readOnly && (
            <FormButtonRow>
              <Button
                variant="outline"
                onPress={handleCancelEdit(formStore, navigate)}
                isDisabled={isSaving}
              >
                {t('common.labels.cancel')}
              </Button>
              <Button
                onPress={handleTestAndSave(formStore, formId, navigate)}
                isDisabled={isFormDisabled || isTesting || isSaving}
                iconBefore={<StandardIcon type="save" />}
              >
                {isTesting
                  ? t('common.labels.testing')
                  : isSaving
                    ? t('common.labels.saving')
                    : formStore.connectionTestError
                      ? t('common.labels.tryAgain')
                      : t('common.labels.testAndSave')}
              </Button>
            </FormButtonRow>
          )}
        </FormContainer>
      </div>
    )
  }
)
