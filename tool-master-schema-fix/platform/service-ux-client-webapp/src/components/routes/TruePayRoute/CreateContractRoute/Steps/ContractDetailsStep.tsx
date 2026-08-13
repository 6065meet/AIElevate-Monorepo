import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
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

const TRANS_BASE = 'routes.truePay.createContract.contractDetails' as const
const CREATE_CONTRACT_ROUTE_SELECTORS =
  TestSelectors.pages.CreateContractRouteSelectors

export const ContractDetailsStep = observer(function ContractDetailsStep() {
  const { t, tPlural } = useTypedI18n()
  const { contractsCreateStore, payersStore, organizationsStore } = useStores()

  // Convert organizations to the format expected by BasicPicker
  const organizationOptions =
    organizationsStore.allOrganizations?.map(org => ({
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
    <PageSection
      testIdKey={
        CREATE_CONTRACT_ROUTE_SELECTORS.contractDetailsStep.containerKey
      }
    >
      <Heading
        level={2}
        variant="h5"
        testIdKey={CREATE_CONTRACT_ROUTE_SELECTORS.contractDetailsStep.titleKey}
      >
        {t(`${TRANS_BASE}.title`)}
      </Heading>
      <SectionSubtitle
        testIdKey={
          CREATE_CONTRACT_ROUTE_SELECTORS.contractDetailsStep.descriptionKey
        }
      >
        {t(`${TRANS_BASE}.description`)}
      </SectionSubtitle>

      <TextField
        label={t(`${TRANS_BASE}.contractName`)}
        value={contractsCreateStore.contractName}
        onChange={handleContractNameChange(contractsCreateStore)}
        placeholder={t(`${TRANS_BASE}.contractNamePlaceholder`)}
        isRequired
        isInvalid={!!contractsCreateStore.contractNameError}
        errorMessage={contractsCreateStore.contractNameError}
        isDisabled={contractsCreateStore.contractNameDisabled}
        autoFocus
        testIdKey={
          CREATE_CONTRACT_ROUTE_SELECTORS.contractDetailsStep
            .contractNameFieldKey
        }
      />
      <BasicPicker<{ id: string; name: string }>
        label={t(`${TRANS_BASE}.payer`)}
        selectedIds={
          contractsCreateStore.payer ? [contractsCreateStore.payer] : []
        }
        onChange={handlePayerPickerChange(contractsCreateStore)}
        options={searchTerm => payersStore.searchPayers(searchTerm)}
        optionKey="id"
        optionLabel="name"
        seedOptions={payerSeedOptions}
        multiple={false}
        placeholder={t(`${TRANS_BASE}.payerPlaceholder`)}
        isInvalid={!!contractsCreateStore.payerError}
        errorMessage={contractsCreateStore.payerError}
        isDisabled={contractsCreateStore.payerDisabled}
        testIdKey={
          CREATE_CONTRACT_ROUTE_SELECTORS.contractDetailsStep.payerFieldKey
        }
      />
      <BasicPicker
        label={t(`${TRANS_BASE}.organization`)}
        options={organizationOptions}
        optionKey="id"
        optionLabel="name"
        placeholder={t(`${TRANS_BASE}.organizationPlaceholder`)}
        selectedCountLabel={count =>
          t(`${TRANS_BASE}.selectedCountLabel`, { count })
        }
        totalCountLabel={count =>
          tPlural(`${TRANS_BASE}.totalCountLabel`, { count })
        }
        selectedIds={contractsCreateStore.organizationIds}
        onChange={handleOrganizationChange(contractsCreateStore)}
        triggerLabelMode="tags"
        tagVariant="light"
        tagShape="pill"
        isInvalid={!!contractsCreateStore.organizationError}
        errorMessage={contractsCreateStore.organizationError}
        isDisabled={contractsCreateStore.organizationDisabled}
        testIdKey={
          CREATE_CONTRACT_ROUTE_SELECTORS.contractDetailsStep
            .organizationFieldKey
        }
      />

      <div className="grid grid-cols-2 gap-4">
        <BasicDatePicker
          label={t(`${TRANS_BASE}.effectiveDate`)}
          value={contractsCreateStore.effectiveDate}
          onChange={handleEffectiveDateChange(contractsCreateStore)}
          isRequired
          isInvalid={!!contractsCreateStore.effectiveDateError}
          errorMessage={contractsCreateStore.effectiveDateError}
          isDisabled={contractsCreateStore.effectiveDateDisabled}
          testIdKey={
            CREATE_CONTRACT_ROUTE_SELECTORS.contractDetailsStep
              .effectiveDateFieldKey
          }
        />

        <BasicDatePicker
          label={t(`${TRANS_BASE}.endDate`)}
          value={contractsCreateStore.endDate}
          onChange={handleEndDateChange(contractsCreateStore)}
          isRequired
          isInvalid={!!contractsCreateStore.endDateError}
          errorMessage={contractsCreateStore.endDateError}
          isDisabled={contractsCreateStore.endDateDisabled}
          testIdKey={
            CREATE_CONTRACT_ROUTE_SELECTORS.contractDetailsStep.endDateFieldKey
          }
        />
      </div>
    </PageSection>
  )
})
