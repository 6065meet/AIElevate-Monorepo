import { action } from 'mobx'
import { ROUTES } from '@/src/config/routeConstants'
import type { EhrConnectionStore } from '@/src/stores/EhrConnectionStore'
import type { EditableSection } from '../OrganizationDrawer/OrganizationSummary.types'

export const handleEditSection = (store: EhrConnectionStore) =>
  action((section: EditableSection) => {
    if (section === 'database') {
      // Reset the connection test so the form opens in editable state
      store.createOrganizationStore.databaseFormStore.resetConnectionTest()
      store.ui.navigate({
        to: ROUTES.EHR_CONNECTION_CREATE_CONNECT,
        replace: false
      })
    } else if (section === 'fileShare') {
      // Reset the connection test so the form opens in editable state
      store.createOrganizationStore.fileShareFormStore.resetConnectionTest()
      store.ui.navigate({
        to: ROUTES.EHR_CONNECTION_CREATE_FILE_SHARE,
        replace: false
      })
    } else {
      store.ui.navigate({
        to: ROUTES.EHR_CONNECTION_CREATE,
        replace: false
      })
    }
  })
