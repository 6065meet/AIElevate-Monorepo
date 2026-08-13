import type { AgGridReact } from 'ag-grid-react'
import type { RefObject } from 'react'
import { Menu } from 'react-aria-components'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BasicMenu,
  MenuItem,
  MenuPopover,
  MenuSubTrigger
} from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import type { AccountsRowData, AccountsStore } from '@/src/stores/AccountsStore'
import { handleExportCsv } from './AccountsUniversalMenu.handlers'

const AccountsRouteSelectors = TestSelectors.pages.AccountsRouteSelectors
const CSV_EXPORT_ITEM_KEY = 'export-menu-item-csv'

interface AccountsUniversalMenuProps {
  store: AccountsStore
  gridRef: RefObject<AgGridReact<AccountsRowData> | null>
}

export function AccountsUniversalMenu({
  store,
  gridRef
}: AccountsUniversalMenuProps) {
  const exportCsv = handleExportCsv(store, gridRef)

  return (
    <BasicMenu
      testIdKey={AccountsRouteSelectors.universalMenu}
      variant="ghost"
      size="icon"
    >
      <MenuSubTrigger>
        <MenuItem id={AccountsRouteSelectors.exportButton}>
          <StandardIcon
            type="download"
            className="w-[1.25rem] h-[1.25rem]"
            testId={AccountsRouteSelectors.exportButtonIcon}
          />
          <span data-testid={AccountsRouteSelectors.exportButtonLabel}>
            {store.t('routes.config.accounts.menu.export.button')}
          </span>
        </MenuItem>
        <MenuPopover>
          <Menu>
            <MenuItem id={CSV_EXPORT_ITEM_KEY} onAction={exportCsv}>
              CSV
            </MenuItem>
          </Menu>
        </MenuPopover>
      </MenuSubTrigger>
    </BasicMenu>
  )
}
