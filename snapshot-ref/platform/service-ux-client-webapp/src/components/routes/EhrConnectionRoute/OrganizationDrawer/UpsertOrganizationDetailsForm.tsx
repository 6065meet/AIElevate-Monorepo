import { useParams } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useId } from 'react'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import {
  BasicSelect,
  Button,
  FormButtonRow,
  FormContainer,
  FormRow,
  ListBoxItem,
  TextField
} from '@/service-design-system'
import { DefaultError } from '@/src/components/ui/LoaderDefaults'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetEhrVendorDataQuery } from '@/src/queries/useGetEhrVendorDataQuery'
import { Route as EditRoute } from '@/src/routes/ehr-connection/organization/$organizationId/edit/route'
import { AdminsSelect } from '../AdminsSelect'
import { useCreateOrganizationDrawerContext } from '../CreateOrganizationDrawer/CreateOrganizationDrawerLayout'
import { useOrganizationDrawerContext } from './OrganizationDrawerContext'
import {
  handleCancelEdit,
  handleFieldChange,
  handleSave
} from './UpsertOrganizationDetailsForm.handlers'

interface UpsertOrganizationDetailsFormProps {
  readOnly?: boolean
}

/**
 * Form component for upserting (creating or updating) organization details
 */
export const UpsertOrganizationDetailsForm = observer(
  function UpsertOrganizationDetailsForm({
    readOnly = false
  }: UpsertOrganizationDetailsFormProps) {
    const { t, tUnsafe } = useTypedI18n()
    const { toast } = useToast()
    const formId = useId()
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
      editDrawerContext?.editOrganizationStore?.detailsFormStore ??
      createDrawerContext?.createOrganizationStore?.detailsFormStore

    // Fetch EHR vendor data (must be called unconditionally per React hooks rules)
    const {
      data: ehrVendorData,
      isLoading: isEhrVendorLoading,
      isError: isEhrVendorError,
      error: ehrVendorError
    } = useGetEhrVendorDataQuery({})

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
        const apiData = organization.organizationEntity.toApiData()
        formStore.initializeFromOrganization(organizationId, apiData)
      }
    }, [formStore, organization, organizationId])

    // During hot reload, context may be temporarily unavailable
    if (!formStore) {
      return null
    }
    const hasError = formStore.loader.isError || isEhrVendorError
    if (hasError) {
      const theError = formStore.loader.error ?? ehrVendorError
      return (
        <DefaultError
          error={theError ?? new Error('Unknown Form load error')}
        />
      )
    }

    const ehrVendors = ehrVendorData ?? []
    const isSaving = formStore.saver.isLoading

    // Show loading when actively loading, when form hasn't been initialized yet, or while EHR vendor data is loading
    // Note: we intentionally omit !organization / !organizationId here - the store's
    // isInitialized flag is the source of truth. Checking !organization causes the form
    // to get stuck in loading when organizationEntity is transiently undefined (e.g. HMR).
    const isFormLoading =
      isEhrVendorLoading ||
      (mode === 'edit'
        ? formStore.loader.isLoading || !formStore.isInitialized
        : false)

    const isFormDisabled = isFormLoading || isSaving

    return (
      <FormContainer
        id={formId}
        isReadOnly={readOnly}
        isDisabled={isFormDisabled}
        isLoading={isFormLoading}
      >
        <FormRow>
          <TextField
            label={formStore.getFieldLabel('name')}
            value={formStore.form.getValue('name')}
            onChange={handleFieldChange(formStore, 'name')}
            placeholder={t(
              'routes.ehrConnection.createOrganization.steps.create.enterName'
            )}
            isRequired={formStore.form.isRequired('name')}
            isInvalid={formStore.form.isInvalid('name')}
            errorMessage={formStore.form.getErrorMessage('name') ?? undefined}
            autoFocus
          />
        </FormRow>

        <FormRow>
          <TextField
            label={formStore.getFieldLabel('description')}
            value={formStore.form.getValue('description') ?? ''}
            onChange={handleFieldChange(formStore, 'description')}
            placeholder={t(
              'routes.ehrConnection.createOrganization.steps.create.enterDescription'
            )}
            isRequired={formStore.form.isRequired('description')}
            isInvalid={formStore.form.isInvalid('description')}
            errorMessage={
              formStore.form.getErrorMessage('description') ?? undefined
            }
          />
        </FormRow>

        <FormRow>
          <BasicSelect
            label={formStore.getFieldLabel('frequency')}
            selectedKey={formStore.form.getValue('frequency')}
            onSelectionChange={value =>
              handleFieldChange(
                formStore,
                'frequency'
              )(value as ConnectionDomain.ConnectionFrequency)
            }
            placeholder={t(
              'routes.ehrConnection.createOrganization.steps.create.selectFrequency'
            )}
            isRequired={formStore.form.isRequired('frequency')}
            isInvalid={formStore.form.isInvalid('frequency')}
            errorMessage={
              formStore.form.getErrorMessage('frequency') ?? undefined
            }
          >
            <ListBoxItem
              id={ensureValue<ConnectionDomain.ConnectionFrequency>('hourly')}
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
              id={ensureValue<ConnectionDomain.ConnectionFrequency>('daily')}
              textValue={t('common.labels.daily')}
            >
              {t('common.labels.daily')}
            </ListBoxItem>
          </BasicSelect>
        </FormRow>

        <FormRow>
          <AdminsSelect
            label={formStore.getFieldLabel('administrators')}
            selectedIds={formStore.form.getValue('administrators')}
            onSelectionChange={handleFieldChange(formStore, 'administrators')}
            onInvalidAdminsFiltered={removedIds => {
              toast({
                title: tUnsafe(
                  'routes.ehrConnection.editOrganization.invalidAdmins.title'
                ),
                description: tUnsafe(
                  'routes.ehrConnection.editOrganization.invalidAdmins.description',
                  { emails: removedIds.join(', ') }
                ),
                variant: 'destructive'
              })
            }}
            isInvalid={formStore.form.isInvalid('administrators')}
            errorMessage={
              formStore.form.getErrorMessage('administrators') ?? undefined
            }
          />
        </FormRow>

        <FormRow>
          <BasicSelect
            label={formStore.getFieldLabel('ehrVendorId')}
            selectedKey={formStore.form.getValue('ehrVendorId')}
            onSelectionChange={value =>
              handleFieldChange(formStore, 'ehrVendorId')(String(value))
            }
            placeholder={t(
              'routes.ehrConnection.createOrganization.steps.create.selectVendor'
            )}
            isRequired={formStore.form.isRequired('ehrVendorId')}
            isInvalid={formStore.form.isInvalid('ehrVendorId')}
            errorMessage={
              formStore.form.getErrorMessage('ehrVendorId') ?? undefined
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
              onPress={async () => {
                const success = await handleSave(formStore, formId)()
                if (success) {
                  // Remove only the 'details' editing flag from URL
                  void navigate({
                    search: prev => ({
                      ...prev,
                      details: undefined
                    })
                  })
                }
              }}
              isDisabled={isFormDisabled}
              iconBefore={<StandardIcon type="save" />}
            >
              {isSaving
                ? t('common.labels.saving')
                : t('common.labels.saveChanges')}
            </Button>
          </FormButtonRow>
        )}
      </FormContainer>
    )
  }
)
