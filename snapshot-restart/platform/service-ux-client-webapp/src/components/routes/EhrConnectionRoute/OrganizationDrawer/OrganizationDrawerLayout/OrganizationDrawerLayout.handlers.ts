import { action } from 'mobx'
import type { EhrConnectionStore } from '@/src/stores/EhrConnectionStore'

/**
 * Handler for closing the drawer
 * Uses the drawer store's close method to trigger proper navigation
 */
export const handleClose = (store: EhrConnectionStore) =>
  action(() => {
    store.drawerStore.close()
  })
