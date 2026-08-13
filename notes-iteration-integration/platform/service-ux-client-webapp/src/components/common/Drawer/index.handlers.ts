import { action } from 'mobx'
import type { DrawerStore } from '@/src/stores/DrawerStore'

/**
 * Handler for Dialog onOpenChange event
 * Triggers requestClose when the drawer is being dismissed
 */
export const handleOpenChange = action(
  (drawerStore: DrawerStore) => (isOpen: boolean) => {
    if (!isOpen) {
      // Use requestClose to allow for unsaved changes confirmation
      void drawerStore.requestClose()
    }
  }
)
