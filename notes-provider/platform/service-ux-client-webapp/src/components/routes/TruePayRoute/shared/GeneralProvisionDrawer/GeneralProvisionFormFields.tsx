import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicSelect, ListBoxItem, TextField } from '@/service-design-system'
import type { NewContractProvisionEntity } from '@/src/entities/NewContractProvisionEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const GeneralProvisionDrawerSelectors =
  TestSelectors.webapp.GeneralProvisionDrawerSelectors

interface GeneralProvisionFormFieldsProps {
  provisionEntity: NewContractProvisionEntity
  planTypeOptions: Array<{ value: string; label: string }>
  isSaving: boolean
}

/**
 * Form fields component for the general provision drawer
 */
export const GeneralProvisionFormFields = observer(
  function GeneralProvisionFormFields({
    provisionEntity,
    planTypeOptions,
    isSaving
  }: GeneralProvisionFormFieldsProps) {
    const { t } = useTypedI18n()

    return (
      <div className="space-y-6">
        {/* Plan Selection */}
        <BasicSelect
          testIdKey={GeneralProvisionDrawerSelectors.planSelectKey}
          label={t(
            'routes.truePay.contractDetails.contractId.provisions.drawer.fields.plan.label'
          )}
          placeholder={t(
            'routes.truePay.contractDetails.contractId.provisions.drawer.fields.plan.placeholder'
          )}
          selectedKey={provisionEntity.planType}
          onSelectionChange={value => {
            if (typeof value === 'string') {
              provisionEntity.setPlanType(value)
            }
          }}
          isRequired
          isDisabled={isSaving}
          isInvalid={provisionEntity.fieldValidation.planType?.isInvalid}
          errorMessage={provisionEntity.fieldValidation.planType?.errorMessage}
        >
          {planTypeOptions.map(option => (
            <ListBoxItem key={option.value} id={option.value}>
              {option.label}
            </ListBoxItem>
          ))}
        </BasicSelect>

        {/* Description */}
        <TextField
          testIdKey={GeneralProvisionDrawerSelectors.descriptionFieldKey}
          label={t(
            'routes.truePay.contractDetails.contractId.provisions.drawer.fields.description.label'
          )}
          placeholder={t(
            'routes.truePay.contractDetails.contractId.provisions.drawer.fields.description.placeholder'
          )}
          value={provisionEntity.description}
          onChange={value => provisionEntity.setDescription(value)}
          isRequired
          isDisabled={isSaving}
          textArea={true}
          controlProps={{
            rows: 4
          }}
          isInvalid={provisionEntity.fieldValidation.description?.isInvalid}
          errorMessage={
            provisionEntity.fieldValidation.description?.errorMessage
          }
        />
      </div>
    )
  }
)
