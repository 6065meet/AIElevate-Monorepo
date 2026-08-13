import {
  iconOverrides,
  type ThemeDefaultParams,
  themeQuartz
} from 'ag-grid-community'

/**
 * Creates custom sort icons for AG Grid based on the current color scheme
 * @param darkMode - Whether dark mode is active
 * @returns Icon overrides configuration for AG Grid
 */
export function createAgGridSortIcons(darkMode: boolean) {
  const currentColor = darkMode ? '#F5F5F5' : '#000'

  return iconOverrides({
    type: 'image',
    mask: false,
    icons: {
      // Map of icon names to images
      asc: {
        svg: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9.99984 15.8334V4.16669M9.99984 4.16669L4.1665 10M9.99984 4.16669L15.8332 10" stroke="${currentColor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      },
      desc: {
        svg: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9.99984 4.16669V15.8334M9.99984 15.8334L15.8332 10M9.99984 15.8334L4.1665 10" stroke="${currentColor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      },
      none: {
        svg: `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5.8335 12.5L10.0002 16.6667L14.1668 12.5M5.8335 7.50001L10.0002 3.33334L14.1668 7.50001" stroke="${currentColor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      },
      menu: {
        svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 6h16M4 12h16M4 18h16" stroke="${currentColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      }
    }
  })
}

/**
 * Theme parameters for all AG Grid implementations
 */
const getAgGridThemeParams = (
  darkMode: boolean
): Partial<ThemeDefaultParams> => ({
  foregroundColor: darkMode ? '#F5F5F5' : 'var(--tokens-nav-text, #252525)',
  backgroundColor: darkMode ? '#222' : '#FFF',
  headerBackgroundColor: darkMode ? '#111' : '#F5F5F5',
  borderColor: 'transparent',
  rowBorder: '1px solid #D3D3D3',
  headerFontWeight: 'bold',
  selectedRowBackgroundColor: darkMode ? '#FDE7D355' : '#FDE7D3',
  rowHoverColor: darkMode ? '#F0F0F033' : '#F0F0F0',
  checkboxCheckedShapeColor: '#FFF',
  checkboxCheckedBackgroundColor: '#EB5D29',
  iconSize: '20px',
  headerVerticalPaddingScale: 0.5,
  rowVerticalPaddingScale: 1.25,
  fontSize: '0.875rem',
  headerFontSize: '0.75rem',
  pinnedColumnBorder: `3px solid ${darkMode ? '#444' : '#D3D3D3'}`,
  headerColumnResizeHandleColor: darkMode ? '#555' : '#D3D3D3',
  headerColumnResizeHandleHeight: '60%',
  headerColumnResizeHandleWidth: 2,
  sideButtonSelectedBackgroundColor: darkMode ? '#333' : '#E8E8E8',
  panelBackgroundColor: darkMode ? '#1A1A1A' : '#FAFAFA',
  sideButtonHoverBackgroundColor: darkMode ? '#2A2A2A' : '#F0F0F0',
  // Menu styling
  borderRadius: '0.375rem',
  menuBorder: '1px solid var(--tokens-base-border, #CACACA)',
  menuBackgroundColor: 'var(--tokens-base-bg, #FFF)',
  menuShadow: '4px 4px 8px 0 rgba(0, 0, 0, 0.25)',
  menuSeparatorColor: 'var(--tokens-base-border, #CACACA)'
})

/**
 * Creates a themed AG Grid configuration
 * @param darkMode - Whether dark mode is active
 * @returns The themed AG Grid configuration
 */
export function createAgGridTheme(darkMode: boolean) {
  const sortIcons = createAgGridSortIcons(darkMode)

  return themeQuartz
    .withParams(getAgGridThemeParams(darkMode))
    .withPart(sortIcons)
}

/**
 * Creates a sidebar configuration for AG Grid with columns tool panel
 * @param labelDefault - Optional label for the columns tool panel
 * @returns Sidebar configuration object
 */
export function createAgGridColumnsSidebar(labelDefault?: string) {
  return {
    toolPanels: [
      {
        id: 'columns',
        labelDefault: labelDefault ?? 'Columns',
        labelKey: 'columns',
        iconKey: 'columns',
        toolPanel: 'agColumnsToolPanel',
        toolPanelParams: {
          suppressRowGroups: true,
          suppressValues: true,
          suppressPivots: true,
          suppressPivotMode: true,
          suppressColumnFilter: false,
          suppressColumnSelectAll: false,
          suppressColumnExpandAll: false,
          suppressSyncLayoutWithGrid: false,
          suppressColumnMove: false
        }
      }
    ],
    defaultToolPanel: ''
  }
}
