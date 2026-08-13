import { observer } from 'mobx-react-lite'
import {
  BasicDatePicker,
  BasicPicker,
  Heading,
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
  handlePayerPickerChange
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

  // Reactively resolve the currently selected payer's display name for edit mode.
  // getPayerById triggers a background API fetch when not cached; the observer
  // will re-render once the fetch completes and populate seedOptions so the
  // trigger label shows the correct name before the picker is opened.
  const existingPayer = contractsCreateStore.payer
    ? payersStore.getPayerById(contractsCreateStore.payer)
    : undefined
  const payerSeedOptions = existingPayer
    ? [{ id: existingPayer.id, name: existingPayer.name }]
    : []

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
      <BasicPicker<{ id: string; name: string }>
        label={t('routes.truePay.createContract.contractDetails.payer')}
        selectedIds={
          contractsCreateStore.payer ? [contractsCreateStore.payer] : []
        }
        onChange={handlePayerPickerChange(contractsCreateStore)}
        options={searchTerm => payersStore.searchPayers(searchTerm)}
        optionKey="id"
        optionLabel="name"
        seedOptions={payerSeedOptions}
        multiple={false}
        placeholder={t(
          'routes.truePay.createContract.contractDetails.payerPlaceholder'
        )}
        isInvalid={!!contractsCreateStore.payerError}
        errorMessage={contractsCreateStore.payerError}
        isDisabled={contractsCreateStore.payerDisabled}
      />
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
