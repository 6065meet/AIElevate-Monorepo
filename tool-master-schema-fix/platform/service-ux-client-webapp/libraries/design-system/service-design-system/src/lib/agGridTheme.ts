import {
  iconOverrides,
  type Theme,
  type ThemeDefaultParams,
  themeQuartz
} from 'ag-grid-community'

const gridBorderRadius = 'var(--rounded-md, 0.375rem)'
// Per the DataGrid Figma component bindings (verified via Figma MCP,
// AI-14917): the grid body binds tokens/nav/bg — the palette's darkest
// surface (#fafafa light / #0c0d0d dark) — while the header binds
// base/bg-page, which in dark mode equals the page content color so the
// header reads as part of the page. Menus/popovers stay on base/bg.
const themeAwareGridBackground = 'var(--tokens-nav-bg, #FAFAFA)'
const menuBackground = 'var(--tokens-base-bg, #FFF)'
const themeAwareGridBorder = '1px solid var(--tokens-base-border, #CACACA)'
// Header-row bottom border per the DataGrid Figma spec (AI-14917). The old
// hand-exported token resolved to pure white in dark mode, which is why this
// was hardcoded; the Figma-generated replacement resolves to neutral-200
// light / neutral-700 dark — subtle in both modes.
const headerRowBorder =
  '1px solid var(--tokens-button-light-primary-light-primary-disabled-border, #E4E4E7)'
const gridCellSpacing = 'var(--spacing-standard-8, 0.5rem)'
const gridCellHorizontalPadding = 'var(--spacing-double-16, 1rem)'
const gridHeaderHeight = '2.25rem'
const gridRowHeight = 'var(--height-large-56, 3.5rem)'
// Short-viewport density: 44px still clears the ~36px avatars and tag
// chips. A JS-side param (not a responsive CSS var) because AG Grid
// measures row height once per theme application — flipping a var at a
// breakpoint crossing would leave already-rendered rows at the old
// height; a new theme object forces the re-measure.
const gridRowHeightCompact = '2.75rem'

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
  compactRows: boolean
): Partial<ThemeDefaultParams> => ({
  // Cell text + header colors per the DataGrid Figma spec (AI-14917):
  // cells use base/text, headers use base/bg-page with text-50 labels.
  foregroundColor: 'var(--tokens-base-text, #252525)',
  backgroundColor: themeAwareGridBackground,
  dataBackgroundColor: themeAwareGridBackground,
  headerBackgroundColor: 'var(--tokens-base-bg-page, #F5F5F5)',
  headerTextColor: 'var(--tokens-base-text-50, #505050)',
  borderColor: 'transparent',
  // Row dividers bind neutral/border in the DataGrid Figma row component
  // (AI-14901) — same as base/border in light, but one tier lighter in dark
  // (#4c4a4f vs #28272a) so the dividers stay visible on the dark rows.
  rowBorder: '1px solid var(--tokens-neutral-border, #CDCBCC)',
  headerRowBorder,
  headerFontWeight: 'bold',
  // Per the design decision closing the AI-14901 hover question (Saya,
  // 2026-07-17): hover and selected are distinct tiers. Selected rows use
  // nav/active-bg (primary-50 pale orange light / secondary-800 navy dark
  // — the ticket's "orange/blue"); hovered rows use the neutral
  // nav/hover-bg (neutral-50 light / neutral-700 dark), matching the
  // convention elsewhere (BasicPicker checklists, sidebar menu buttons).
  selectedRowBackgroundColor: 'var(--tokens-nav-active-bg, #FBEEEA)',
  rowHoverColor: 'var(--tokens-nav-hover-bg, #F3F2F2)',
  checkboxCheckedShapeColor: 'var(--tokens-button-text-base, #FFF)',
  checkboxCheckedBackgroundColor:
    'var(--tokens-button-primary-primary-bg, #EB5D29)',
  iconSize: '20px',
  // Taller rows in scrolling lists (columns tool panel, set filters, dropdowns)
  // so each item can carry BasicPicker-style spacing: an ~8px gap between rows
  // plus py-1.5 internal padding around the 20px checkbox (see ag-grid-overrides
  // .css). The default 28px leaves no vertical room for that padding.
  listItemHeight: '2.5rem',
  cellHorizontalPadding: gridCellHorizontalPadding,
  cellWidgetSpacing: gridCellSpacing,
  rowHeight: compactRows ? gridRowHeightCompact : gridRowHeight,
  headerHeight: gridHeaderHeight,
  fontSize: '0.875rem',
  headerFontSize: '0.75rem',
  pinnedColumnBorder: '3px solid var(--tokens-base-border, #D3D3D3)',
  headerColumnResizeHandleColor: 'var(--tokens-base-border, #D3D3D3)',
  headerColumnResizeHandleHeight: '60%',
  headerColumnResizeHandleWidth: 2,
  sidePanelBorder: themeAwareGridBorder,
  // The vertical "Columns" rail binds base/column-button in the DataGrid
  // Figma component (#f3f2f2 light / #28272a dark) — without this AG derives
  // a chrome color from the grid background, which is too dark.
  // The side bar hosts the columns tool panel — an interactive floating
  // panel like the picker popovers, so it shares their base/bg surface
  // (pure white light): on the old base-column-button tint the
  // nav/active-bg selected state was nearly invisible in light mode. The
  // DataGrid Figma page has no columns-panel comp to bind against
  // (flagged to design).
  sideBarBackgroundColor: menuBackground,
  sideButtonSelectedBackgroundColor:
    'var(--tokens-base-column-button, #E8E8E8)',
  // The columns tool panel is an interactive floating panel like the picker
  // popovers, so it shares their base/bg surface (pure white light) — on the
  // off-white bg-drawer tint the nav/active-bg selected state was nearly
  // invisible in light mode, and the DataGrid Figma page has no columns-panel
  // comp to bind against (flagged to design).
  panelBackgroundColor: menuBackground,
  sideButtonHoverBackgroundColor: 'var(--tokens-nav-hover-bg, #F0F0F0)',
  // Menu styling
  borderRadius: gridBorderRadius,
  // The DataGrid Figma component borders its container with base/border in
  // both modes (dark resolves to #28272a now, not the old too-bright grey
  // that this used to be disabled for).
  wrapperBorder: themeAwareGridBorder,
  wrapperBorderRadius: gridBorderRadius,
  menuBorder: themeAwareGridBorder,
  menuBackgroundColor: menuBackground,
  menuShadow: '4px 4px 8px 0 rgba(0, 0, 0, 0.25)',
  menuSeparatorColor: 'var(--tokens-base-border, #CACACA)'
})

/**
 * Creates a themed AG Grid configuration
 * @param darkMode - Whether dark mode is active
 * @param compactRows - Denser rows for short viewports (pass
 *   useIsShortViewport() so the theme identity changes when the
 *   breakpoint is crossed and the grid re-measures row heights)
 * @returns The themed AG Grid configuration
 */
// Explicit annotation: the inferred `Theme<ThemeDefaultParams & …part params>`
// references unexported ag-grid module paths, which makes declaration emit
// fail (TS2742) and silently drops this file from the dist types.
export function createAgGridTheme(
  darkMode: boolean,
  compactRows = false
): Theme<ThemeDefaultParams> {
  const sortIcons = createAgGridSortIcons(darkMode)

  return themeQuartz
    .withParams(getAgGridThemeParams(compactRows))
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
