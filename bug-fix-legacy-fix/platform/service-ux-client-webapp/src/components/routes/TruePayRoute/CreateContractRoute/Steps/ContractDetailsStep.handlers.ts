import type { CalendarDate } from '@internationalized/date'
import { action } from 'mobx'
import { isDefined } from '@/service-design-system/lib/predicates'
import type { ContractsCreateStore } from '@/src/stores/ContractsCreateStore'

export const handleContractNameChange = (
  contractsCreateStore: ContractsCreateStore
) =>
  action((value: string) => {
    contractsCreateStore.setContractName(value)
  })

export const handlePayerChange = (contractsCreateStore: ContractsCreateStore) =>
  action((value: string | number | null | undefined) => {
    contractsCreateStore.setPayer(isDefined(value) ? String(value) : '')
  })

export const handleOrganizationChange = (
  contractsCreateStore: ContractsCreateStore
) =>
  action((selectedItems: Array<{ id: string; name: string }>) => {
    contractsCreateStore.setOrganization(selectedItems.map(item => item.id))
  })

export const handleEffectiveDateChange = (
  contractsCreateStore: ContractsCreateStore
) =>
  action((value: CalendarDate | null) => {
    contractsCreateStore.setEffectiveDate(value)
  })

export const handleEndDateChange = (
  contractsCreateStore: ContractsCreateStore
) =>
  action((value: CalendarDate | null) => {
    contractsCreateStore.setEndDate(value)
  })
