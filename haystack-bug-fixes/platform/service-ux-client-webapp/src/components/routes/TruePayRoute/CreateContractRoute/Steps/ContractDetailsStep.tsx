import { observer } from 'mobx-react-lite'
import {
  BasicDatePicker,
  BasicPicker,
  BasicSelect,
  Heading,
  ListBoxItem,
  TextField
} from '@/service-design-system'
import PageSection from '@/src/components/ui/PageSection'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  handleContractNameChange,
  handleEffectiveDateChange,
  handleEndDateChange,
  handleOrganizationChange,
  handlePayerChange
} from './ContractDetailsStep.handlers'

export const ContractDetailsStep = observer(function ContractDetailsStep() {
  const { t, tPlural } = useTypedI18n()
  const { contractsCreateStore, payersStore, organizationFilterStore } =
    useStores()

  // Convert organizations to the format expected by BasicPicker
  const organizationOptions =
    organizationFilterStore.allOrganizations?.map(org => ({
      id: org.id,
      name: org.name
    })) || []

  // Get payers from the store
  const payers = payersStore.payers

  return (
    <PageSection>
      <Heading level={2} variant="h5">
        {t('routes.truePay.createContract.contractDetails.title')}
      </Heading>
      <SectionSubtitle>
        {t('routes.truePay.createContract.contractDetails.description')}
      </SectionSubtitle>

      <TextField
        label={t('routes.truePay.createContract.contractDetails.contractName')}
        value={contractsCreateStore.contractName}
        onChange={handleContractNameChange(contractsCreateStore)}
        placeholder={t(
          'routes.truePay.createContract.contractDetails.contractNamePlaceholder'
        )}
        isRequired
        isInvalid={!!contractsCreateStore.contractNameError}
        errorMessage={contractsCreateStore.contractNameError}
        isDisabled={contractsCreateStore.contractNameDisabled}
        autoFocus
      />
      <BasicSelect
        label={t('routes.truePay.createContract.contractDetails.payer')}
        value={contractsCreateStore.payer}
        onChange={handlePayerChange(contractsCreateStore)}
        placeholder={t(
          'routes.truePay.createContract.contractDetails.payerPlaceholder'
        )}
        isRequired
        isInvalid={!!contractsCreateStore.payerError}
        errorMessage={contractsCreateStore.payerError}
        isDisabled={contractsCreateStore.payerDisabled}
        isClearable={!!contractsCreateStore.payer}
      >
        {payers
          .sort((a, b) =>
            a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase())
          )
          .map(payer => (
            <ListBoxItem id={payer.id} key={payer.id} textValue={payer.name}>
              {payer.name}
            </ListBoxItem>
          ))}
      </BasicSelect>
      <BasicPicker
        label={t('routes.truePay.createContract.contractDetails.organization')}
        options={organizationOptions}
        optionKey="id"
        optionLabel="name"
        placeholder={t(
          'routes.truePay.createContract.contractDetails.organizationPlaceholder'
        )}
        selectedCountLabel={count =>
          t(
            'routes.truePay.createContract.contractDetails.selectedCountLabel',
            {
              count
            }
          )
        }
        totalCountLabel={count =>
          tPlural(
            'routes.truePay.createContract.contractDetails.totalCountLabel',
            {
              count
            }
          )
        }
        selectedIds={contractsCreateStore.organizationIds}
        onChange={handleOrganizationChange(contractsCreateStore)}
        triggerLabelMode="tags"
        tagVariant="light"
        tagShape="pill"
        isInvalid={!!contractsCreateStore.organizationError}
        errorMessage={contractsCreateStore.organizationError}
        isDisabled={contractsCreateStore.organizationDisabled}
      />

      <div className="grid grid-cols-2 gap-4">
        <BasicDatePicker
          label={t(
            'routes.truePay.createContract.contractDetails.effectiveDate'
          )}
          value={contractsCreateStore.effectiveDate}
          onChange={handleEffectiveDateChange(contractsCreateStore)}
          isRequired
          isInvalid={!!contractsCreateStore.effectiveDateError}
          errorMessage={contractsCreateStore.effectiveDateError}
          isDisabled={contractsCreateStore.effectiveDateDisabled}
        />

        <BasicDatePicker
          label={t('routes.truePay.createContract.contractDetails.endDate')}
          value={contractsCreateStore.endDate}
          onChange={handleEndDateChange(contractsCreateStore)}
          isRequired
          isInvalid={!!contractsCreateStore.endDateError}
          errorMessage={contractsCreateStore.endDateError}
          isDisabled={contractsCreateStore.endDateDisabled}
        />
      </div>
    </PageSection>
  )
})
