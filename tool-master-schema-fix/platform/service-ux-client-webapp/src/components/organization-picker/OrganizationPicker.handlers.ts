import { action } from 'mobx'
import type { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import type { OrganizationsStore } from '@/src/stores/OrganizationsStore'

export const handleChange = (store: OrganizationsStore) =>
  action((selectedItems: OrganizationEntity[]): void => {
    store.setSelectedIds(selectedItems)
  })
