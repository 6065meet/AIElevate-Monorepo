import { observer } from 'mobx-react-lite'
import {
  BasicDatePicker,
  BasicPicker,
  BasicSelect,
  ErrorMessage,
  Heading,
  ListBoxItem,
  Skeleton,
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

interface ContractDetailsStepProps {
  stepNumber: number
}

export const ContractDetailsStep = observer(function ContractDetailsStep({
  stepNumber
}: ContractDetailsStepProps) {
  const { t, tPlural } = useTypedI18n()
  const { contractsCreateStore, contractPayersStore, organizationFilterStore } =
    useStores()

  // Convert organizations to the format expected by BasicPicker
  const organizationOptions =
    organizationFilterStore.allOrganizations?.map(org => ({
      id: org.id || '',
      name: org.name
    })) || []

  // Get payers from the store
  const payers = contractPayersStore.payers
  const isLoadingPayers = contractPayersStore.isLoading

  // Get organizations loading state
  const isLoadingOrganizations = organizationFilterStore.isLoading

  return (
    <PageSection>
      <Heading level={2} variant="h5">
        {t('routes.truePay.createContract.contractDetails.title', {
          stepNumber
        })}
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

      {isLoadingPayers ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
      ) : payers.length > 0 ? (
        <BasicSelect
          label={t('routes.truePay.createContract.contractDetails.payer')}
          value={contractsCreateStore.payer}
          onChange={handlePayerChange(contractsCreateStore)}
          placeholder={t(
            'routes.truePay.createContract.contractDetails.payerPlaceholder'
          )}
          isInvalid={!!contractsCreateStore.payerError}
          errorMessage={contractsCreateStore.payerError}
          isDisabled={contractsCreateStore.payerDisabled}
        >
          {payers.map(payer => (
            <ListBoxItem id={payer.id} key={payer.id} textValue={payer.name}>
              {payer.name}
            </ListBoxItem>
          ))}
        </BasicSelect>
      ) : (
        <ErrorMessage isInvalid>{'No payers available'}</ErrorMessage>
      )}

      {isLoadingOrganizations ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
      ) : (
        <BasicPicker
          label={t(
            'routes.truePay.createContract.contractDetails.organization'
          )}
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
      )}

      <div className="grid grid-cols-2 gap-4">
        <BasicDatePicker
          label={t(
            'routes.truePay.createContract.contractDetails.effectiveDate'
          )}
          value={contractsCreateStore.effectiveDate}
          onChange={handleEffectiveDateChange(contractsCreateStore)}
          isInvalid={!!contractsCreateStore.effectiveDateError}
          errorMessage={contractsCreateStore.effectiveDateError}
          isDisabled={contractsCreateStore.effectiveDateDisabled}
        />

        <BasicDatePicker
          label={t('routes.truePay.createContract.contractDetails.endDate')}
          value={contractsCreateStore.endDate}
          onChange={handleEndDateChange(contractsCreateStore)}
          isInvalid={!!contractsCreateStore.endDateError}
          errorMessage={contractsCreateStore.endDateError}
          isDisabled={contractsCreateStore.endDateDisabled}
        />
      </div>
    </PageSection>
  )
})
