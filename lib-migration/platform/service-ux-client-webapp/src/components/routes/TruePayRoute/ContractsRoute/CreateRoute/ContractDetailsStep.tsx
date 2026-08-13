import {
  BasicPicker,
  BasicSelect,
  Heading,
  TextField
} from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import PageSection from '@/src/components/ui/PageSection'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractDateField } from './ContractDateField'

interface ContractDetailsStepProps {
  contractName: string
  onContractNameChange: (value: string) => void
  payer: string
  onPayerChange: (value: string) => void
  organization: string[]
  onOrganizationChange: (value: string[]) => void
  effectiveDate: string
  onEffectiveDateChange: (value: string) => void
  endDate: string
  onEndDateChange: (value: string) => void
}

export const ContractDetailsStep = observer(function ContractDetailsStep({
  contractName,
  onContractNameChange,
  payer,
  onPayerChange,
  organization,
  onOrganizationChange,
  effectiveDate,
  onEffectiveDateChange,
  endDate,
  onEndDateChange
}: ContractDetailsStepProps) {
  const { t, tPlural } = useTypedI18n()
  const { organizationFilterStore } = useStores()

  // Convert organizations to the format expected by BasicPicker
  const organizationOptions =
    organizationFilterStore.allOrganizations?.map(org => ({
      id: org.id || '',
      name: org.name
    })) || []

  return (
    <PageSection>
      <Heading level={2} variant="h5">
        {t('routes.truePay.contracts.create.step1.title')}
      </Heading>
      <SectionSubtitle>
        {t('routes.truePay.contracts.create.step1.description')}
      </SectionSubtitle>

      <TextField
        label={t('routes.truePay.contracts.create.step1.contractName')}
        value={contractName}
        onChange={onContractNameChange}
        placeholder={t(
          'routes.truePay.contracts.create.step1.contractNamePlaceholder'
        )}
        isRequired
      />

      <BasicSelect
        label={t('routes.truePay.contracts.create.step1.payer')}
        selectedKey={payer}
        onSelectionChange={value => onPayerChange(String(value))}
        placeholder={t(
          'routes.truePay.contracts.create.step1.payerPlaceholder'
        )}
        isRequired
        isDisabled
      >
        {/* Empty - no payer options yet */}
        {[]}
      </BasicSelect>

      <BasicPicker
        label={t('routes.truePay.contracts.create.step1.organization')}
        options={organizationOptions}
        optionKey="id"
        optionLabel="name"
        placeholder={t(
          'routes.truePay.contracts.create.step1.organizationPlaceholder'
        )}
        selectedCountLabel={count =>
          t('routes.truePay.contracts.create.step1.selectedCountLabel', {
            count
          })
        }
        totalCountLabel={count =>
          tPlural('routes.truePay.contracts.create.step1.totalCountLabel', {
            count
          })
        }
        selectedIds={organization}
        onChange={selectedItems =>
          onOrganizationChange(selectedItems.map(item => item.id))
        }
        triggerLabelMode="tags"
      />

      <div className="grid grid-cols-2 gap-4">
        <ContractDateField
          label={t('routes.truePay.contracts.create.step1.effectiveDate')}
          value={effectiveDate}
          onChange={onEffectiveDateChange}
          isRequired
        />

        <ContractDateField
          label={t('routes.truePay.contracts.create.step1.endDate')}
          value={endDate}
          onChange={onEndDateChange}
          isRequired
        />
      </div>
    </PageSection>
  )
})
