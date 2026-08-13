import type { CalendarDate } from '@internationalized/date'
import { action } from 'mobx'
import { isDefined } from '@/service-design-system/lib/predicates'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleContractNameChange = action(
  (contractsCreateStore: ContractsCreateStore) => (value: string) => {
    contractsCreateStore.setContractName(value)
  }
)

export const handlePayerChange = action(
  (contractsCreateStore: ContractsCreateStore) =>
    (value: string | number | null | undefined) => {
      contractsCreateStore.setPayer(isDefined(value) ? String(value) : '')
    }
)

export const handleOrganizationChange = action(
  (contractsCreateStore: ContractsCreateStore) =>
    (selectedItems: Array<{ id: string; name: string }>) => {
      contractsCreateStore.setOrganization(selectedItems.map(item => item.id))
    }
)

export const handleEffectiveDateChange = action(
  (contractsCreateStore: ContractsCreateStore) =>
    (value: CalendarDate | null) => {
      contractsCreateStore.setEffectiveDate(value)
    }
)

export const handleEndDateChange = action(
  (contractsCreateStore: ContractsCreateStore) =>
    (value: CalendarDate | null) => {
      contractsCreateStore.setEndDate(value)
    }
)
