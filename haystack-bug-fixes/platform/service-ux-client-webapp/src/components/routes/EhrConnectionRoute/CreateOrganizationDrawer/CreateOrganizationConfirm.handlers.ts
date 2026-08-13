import { action } from 'mobx'
import { ROUTES } from '@/src/config/routeConstants'
import type { EhrConnectionStore } from '@/src/stores/EhrConnectionStore'

export const handleEditSection = (store: EhrConnectionStore) =>
  action((section: 'details' | 'database') => {
    store.ui.navigate({
      to:
        section === 'database'
          ? ROUTES.EHR_CONNECTION_CREATE_CONNECT
          : ROUTES.EHR_CONNECTION_CREATE,
      replace: false
    })
  })
