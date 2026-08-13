import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community'
import {
  ClipboardModule,
  ColumnMenuModule,
  ColumnsToolPanelModule,
  ContextMenuModule,
  LicenseManager,
  MasterDetailModule,
  ServerSideRowModelApiModule,
  ServerSideRowModelModule,
  SideBarModule
} from 'ag-grid-enterprise'
import { baseConfig } from '@/src/environment/config'

let registered = false

/**
 * Registers the ag-grid modules and license key on first use.
 *
 * Called at module scope by the components that render AgGridReact (instead of
 * at app boot in initApp) so ag-grid-enterprise is bundled with the lazy grid
 * route chunks rather than the boot-critical path, where it accounted for the
 * bulk of a ~2MB eagerly-loaded chunk.
 *
 * Only the enterprise modules the app actually uses are registered (instead of
 * AllEnterpriseModule): the unused ones (integrated charts, pivoting, row
 * grouping, set/multi/advanced filters, excel export, cell selection, status
 * bar, sparklines, tree data...) roughly double the bundle and its parse/eval
 * cost. If a new enterprise feature is adopted, AG Grid logs error #200
 * naming the missing module - add it here.
 */
export function ensureAgGridRegistered(): void {
  if (registered) {
    return
  }
  registered = true
  ModuleRegistry.registerModules([
    AllCommunityModule,
    // Server-side row model + its imperative api (refreshServerSide)
    ServerSideRowModelModule,
    ServerSideRowModelApiModule,
    // Columns tool panel in the sidebar (createAgGridColumnsSidebar)
    ColumnsToolPanelModule,
    SideBarModule,
    // Header kebab menu
    ColumnMenuModule,
    // Right-click menu and its copy actions
    ContextMenuModule,
    ClipboardModule,
    // RolesRoute expandable detail rows
    MasterDetailModule
  ])
  LicenseManager.setLicenseKey(baseConfig.VITE_AG_GRID_LICENSE_KEY)
}
