import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicSelect, ListBoxItem, TextField } from '@/service-design-system'
import type { ContractProvisionsStore } from '@/src/stores/ContractProvisionsStore'

const ProvisionDrawerSelectors = TestSelectors.webapp.ProvisionDrawerSelectors

interface ProvisionFormFieldsProps {
  provisionsStore: ContractProvisionsStore
}

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.provisions.drawer.fields' as const

/**
 * Form fields component for the general provision drawer
 */
export const ProvisionFormFields = observer(function ProvisionFormFields({
  provisionsStore
}: ProvisionFormFieldsProps) {
  const { t } = provisionsStore

  return (
    <div className="space-y-6">
      {/* Description */}
      <TextField
        testIdKey={ProvisionDrawerSelectors.descriptionFieldKey}
        label={t(`${TRANS_BASE}.description.label`)}
        placeholder={t(`${TRANS_BASE}.description.placeholder`)}
        value={provisionsStore.drawerDescription}
        onChange={value => provisionsStore.setDrawerDescription(value)}
        isRequired
        controlProps={{
          rows: 4
        }}
        isInvalid={provisionsStore.drawerFieldValidation.description.isInvalid}
        errorMessage={
          provisionsStore.drawerFieldValidation.description.errorMessage
        }
        textArea
        autoFocus
      />
      {/* Plan Selection */}
      <BasicSelect
        testIdKey={ProvisionDrawerSelectors.planSelectKey}
        label={t(`${TRANS_BASE}.plan.label`)}
        placeholder={t(`${TRANS_BASE}.plan.placeholder`)}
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
      >
        {provisionsStore.planTypeOptions.map(option => (
          <ListBoxItem key={option.value} id={option.value}>
            {option.label}
          </ListBoxItem>
        ))}
      </BasicSelect>
    </div>
  )
})
