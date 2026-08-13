/**
 * Claims Page Selectors
 * Organized by sections and components within the claims page
 */
export const ClaimsPage = {
  /**
   * Navigation
   */
  navigation: {
    claimsLink: 'a[aria-label="Claim Flow"]'
  },

  /**
   * Page headers and titles
   */
  headers: {
    claimsPageTitle: 'div[data-testid="page-content"] h1',
    claimIdInterface: 'div.items-center > h1'
  },

  /**
   * Filters and dropdowns
   */
  filters: {
    orgNameDropdown: 'header button[data-testid="basic-picker--button"]',
    orgNameTextbox: 'input[placeholder="Organization Name"]',
    orgNameCheckbox: 'div[data-testid="basic-picker--gridlistitem"] label',
    filterButton: (option: string) =>
      `div.items-center button[data-testid="basic-picker--button"] span:contains(${option})`,
    claimIdFilterTextbox: 'input[placeholder="Claim ID"]',
    claimFilterCheckbox: 'label[slot="selection"] div',
    showAllOrgNameCheckbox: 'button[aria-label="Show all organizations"]'
  },

  /**
   * Search components
   */
  search: {
    searchTextbox: 'input[aria-label="Search claims"]',
    searchMagnifyingGlass: 'svg.lucide-search',
    searchXIcon: 'button[data-testid="textfield-clear-button"]'
  },

  /**
   * Table columns
   */
  columns: {
    claimIdColumn: 'div.ag-center-cols-container div[col-id="id"]',
    encounterIdColumn: 'div[col-id="encounterId"][role="gridcell"]',
    claimId: 'div[col-id="id"][role="gridcell"]',
    patientNameColumn: 'div[col-id="patientName"][role="gridcell"]',
    patientIdColumn: 'div[col-id="patientId"][role="gridcell"]',
    payerColumn: 'div[col-id="payer"][role="gridcell"]',
    ehrStatusColumn: 'div[aria-label="Complete"]',
    potentialRevenueColumn: 'div[col-id="potentialAmount"][role="gridcell"]'
  },

  /**
   * Claim detail interface
   */
  claimDetails: {
    patientId: 'div.font-normal span:nth-child(4)',
    totalBilledAmount:
      'button[aria-label="metric-billedAmount"] div.font-bold span',
    closeIcon: 'button[data-variant="link"]'
  },

  /**
   * Counts and pagination
   */
  counts: {
    claimsCount: 'span[data-testid="fancy-data-table--page-description"]'
  },

  /**
   * General elements
   */
  general: {
    bodyTag: 'body'
  },

  /**
   * Messages and notifications
   */
  messages: {
    noClaimsMessage: 'div[data-ref="eOverlayWrapper"] h2'
  },

  /**
   * Sorting Indicators
   */
  sortingIndicators: {
    claimIdSortIndicator: 'div[col-id="id"] span[data-ref="eSortIndicator"]',
    lastUpdatedSortIndicator:
      'div[col-id="lastUpdated"] span[data-ref="eSortIndicator"]'
  }
} as const

export type ClaimsPageSelectors = typeof ClaimsPage
