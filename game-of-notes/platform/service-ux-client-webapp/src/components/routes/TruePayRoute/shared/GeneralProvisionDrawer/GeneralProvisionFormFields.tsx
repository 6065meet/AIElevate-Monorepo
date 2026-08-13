import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicSelect, ListBoxItem, TextField } from '@/service-design-system'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'

const GeneralProvisionDrawerSelectors =
  TestSelectors.webapp.GeneralProvisionDrawerSelectors

interface GeneralProvisionFormFieldsProps {
  provisionsStore: ContractProvisionsStore
}

/**
 * Form fields component for the general provision drawer
 */
export const GeneralProvisionFormFields = observer(
  function GeneralProvisionFormFields({
    provisionsStore
  }: GeneralProvisionFormFieldsProps) {
    const { t } = provisionsStore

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
          selectedKey={provisionsStore.drawerPlanType}
          onSelectionChange={value => {
            if (typeof value === 'string') {
              provisionsStore.setDrawerPlanType(value)
            }
          }}
          isRequired
          isInvalid={provisionsStore.drawerFieldValidation.planType.isInvalid}
          errorMessage={
            provisionsStore.drawerFieldValidation.planType.errorMessage
          }
          autoFocus
        >
          {provisionsStore.planTypeOptions.map(option => (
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
          value={provisionsStore.drawerDescription}
          onChange={value => provisionsStore.setDrawerDescription(value)}
          isRequired
          textArea={true}
          controlProps={{
            rows: 4
          }}
          isInvalid={
            provisionsStore.drawerFieldValidation.description.isInvalid
          }
          errorMessage={
            provisionsStore.drawerFieldValidation.description.errorMessage
          }
        />
      </div>
    )
  }
)
