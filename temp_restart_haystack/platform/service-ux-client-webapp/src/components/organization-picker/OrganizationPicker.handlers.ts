import { action } from 'mobx'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { OrganizationsStore } from '@/src/stores/OrganizationsStore'

export const handleChange = (store: OrganizationsStore) =>
  action(
    (
      selectedItems: OrganizationDomain.OrganizationSummaryGetResponse[]
    ): void => {
      store.setSelectedIds(selectedItems)
    }
  )
