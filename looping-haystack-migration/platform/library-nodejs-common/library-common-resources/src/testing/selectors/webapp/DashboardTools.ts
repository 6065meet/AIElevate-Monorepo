/**
 * Dashboard Tools Component Selectors
 * Webapp-specific component for dashboard toolbar with date picker and menu actions.
 */

export const DashboardToolsSelectors = {
  /** Dashboard tools container */
  container: 'dashboard-tools',

  /** Date range picker section */
  dateRangePicker: 'dashboard-tools--date-range-picker',

  /** Menu section */
  menu: {
    /** Menu container */
    container: 'dashboard-tools--menu',

    /** Export menu items */
    export: {
      /** Export PDF menu item */
      pdf: 'dashboard-tools--export-pdf',
      /** Export PDF menu item icon */
      pdfIcon: 'dashboard-tools--export-pdf-icon',
      /** Export PDF menu item label text */
      pdfLabel: 'dashboard-tools--export-pdf-label'
    },

    /** Share report menu item */
    shareReport: {
      /** Share report menu item */
      item: 'dashboard-tools--share-report',
      /** Share report menu item icon */
      icon: 'dashboard-tools--share-report-icon',
      /** Share report menu item label text */
      label: 'dashboard-tools--share-report-label'
    }
  }
} as const
