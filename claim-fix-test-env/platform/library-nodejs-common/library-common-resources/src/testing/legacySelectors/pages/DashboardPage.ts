/**
 * Dashboard Page Selectors
 * Organized by sections and components within the dashboard page
 */
export const DashboardPage = {
  /**
   * Navigation links
   */
  navigation: {
    dashboardLink: 'a[href="/dashboard"]',
    configLink: 'a[href="/config"]',
    ehrConnectionLink: 'a[href="/ehr-connection"]'
  },

  /**
   * Overview section
   */
  overview: {
    overviewCard:
      'div[data-testid="overview_area"] div.ailevate-card-content.p-4.pt-0',
    welcomeTile:
      'div.flex.flex-col.gap-2.flex-1.justify-between > div.flex.flex-col.gap-2 > div:nth-child(2)',
    savingsTile: 'h2.text-black.dark\\:text-white',
    grettingText: 'div h1',
    lastYearSavingText: 'div.sm\\:pl-6 p',
    savingInLastYear:
      'div[data-testid="dashboard-overview-route--welcome-card"] p:contains("in the last year")',
    goToClaimButton:
      'div[data-testid="dashboard-overview-route--welcome-card"] a'
  },

  /**
   * Performance section
   */
  performance: {
    performanceTab: 'h2.flex-1.text-black.dark\\:text-white.text-\\[1.25rem\\]'
  },

  /**
   * Revenue metrics
   */
  revenue: {
    revenueRecoveryTile: '#welcome h2',
    revenuRecollectionRateTitle: '#revenue_recollection_rate h3',
    shortDesc: '#revenue_recollection_rate div.text-lg',
    totalRevenueCollectedLabel:
      '#revenue_recollection_rate div[data-testid="dashboard-kpi-widget-main-factoid"]',
    dateInterval:
      '#revenue_recollection_rate g.recharts-xAxis text[orientation="bottom"] tspan',
    revenueRecollectionXAxis:
      '#revenue_recollection_rate g.xAxis text.recharts-text.recharts-label tspan',
    recollectionRateYAxis: 'div:contains("Recollection Rate")',
    potenialRevenueTile:
      'div[data-testid="dashboard-overview-route--welcome-card"] h3',
    potenialRevenueTileLastMonth: 'div.sm\\:pr-6',
    potenialRevenueTileLastYear: 'div.sm\\:pl-6',
    revenueRecollectionMatricTextInPdf:
      '#revenue_recollection_rate [data-testid="dashboard-kpi-print-payer-breakdown"] div.justify-between > span'
  },

  /**
   * Account Receivable section
   */
  accountsReceivable: {
    accountReceivableHeaderLabel:
      'div[data-testid="accounts_receivable_widget"] h3',
    accountReceivableDateInterval:
      'div[data-testid="accounts_receivable_widget"] text[orientation="bottom"] tspan',
    accountReceivableMainMatricLabelInPdf:
      'div[data-testid="accounts_receivable_widget"] span[data-testid="dashboard-factoid-fact"]',
    accountReceivableMainMatricLabel:
      'div[data-testid="accounts_receivable_widget"] span[data-testid="dashboard-factoid-fact"]',
    agingBucketLabel:
      'div[data-testid="accounts_receivable_widget"] div[data-testid="dashboard-kpi-print-payer-breakdown"] span:contains("Aging Buckets")',
    agingBucketValue: (value: string) =>
      `div[data-testid="accounts_receivable_widget"] div[data-testid="dashboard-kpi-print-payer-breakdown"] span.font-medium:contains("${value}")`
  },

  /**
   * Write-Off Ratio section
   */
  writeOffRatio: {
    writeOffRatioHeader: 'div[data-testid="write_off_ratio_widget"] h3',
    writeOffRatioDesc:
      'div[data-testid="write_off_ratio_widget"] div.font-normal',
    writeOffRatioDateInterval:
      'div[data-testid="write_off_ratio_widget"] text[orientation="bottom"] tspan',
    writeOffRatioMainMatricLabelInPdf:
      'div[data-testid="write_off_ratio_widget"] span[data-testid="dashboard-factoid-fact"]',
    writeOffRatioMainMatricLabel:
      'div[data-testid="write_off_ratio_widget"] span[data-testid="dashboard-factoid-fact"]',
    writeOffRatioSection:
      '[data-testid="dashboard-kpi-widget--write_off_ratio"]'
  },

  /**
   * Filters and controls
   */
  filters: {
    dateSelectorDropdown: 'button[aria-label="Date Range"]',
    dateFilter: 'div[data-selection-mode="single"]',
    dateRangFilterText: 'button[aria-label="Date Range"]',
    customDateForToday:
      'div[data-placement="bottom"] div[role="button"][data-today="true"]'
  },

  /**
   * Menu and actions
   */
  menu: {
    kabobMenu: 'div[data-testid="dashboard-tools"] button[aria-label="Menu"]',
    menuItem: (label: string) =>
      `div[data-testid="dashboard-universal-menu"] div:contains("${label}")`
  },

  /**
   * Messages and notifications
   */
  messages: {
    toastMessageLabel: 'div[data-testid="toast-title"]',
    errorMessage: 'span[data-testid="error-card-message"]'
  },

  /**
   * Loading and status
   */
  loading: {
    shimmerLoading: '.ailds-loader'
  },

  /**
   * Charts and visualizations
   */
  charts: {
    overviewSvgImages: 'div[data-testid="overview_area"] svg',
    perfromanceSvgImages: 'div[data-testid="performance_area"] svg'
  },

  /**
   * PDF export elements
   */
  pdf: {
    pdfReportTitle: 'div#cover h2',
    datRangePdfText: 'div.flex-col.gap-2 p.font-semibold',
    generatedByEmaiText: 'div:nth-child(1) > p.text-sm',
    creartedDateInPdf: 'div:nth-child(2) > p.text-sm',
    orgnizationLabelInPdf: 'div:nth-child(3) > h3',
    companyUrlInPdf: 'div.mt-2 a',
    tableOfContentInPdf: '#toc h2',
    coverLogo:
      'div#cover div.justify-end svg[data-testid="platformlogo-with-icon"]',
    poweredByLogo: 'svg[aria-label="Powered by Ailevate"]',
    coverFooter: '#cover div.print-footer',
    coverHeader: '#cover div.print-header',
    tableOfContentPage: `#cover + .print\\:break-after-all + #toc`,
    footerPagination: (startPageNumber: string, endPageNumber: string) =>
      `div.print-footer span:nth-child(2):contains("Page ${startPageNumber} of ${endPageNumber}")`,
    tocHeader: '#toc div.print-header',
    tocFooter: '#toc div.print-footer',
    tableOfContentLink: (link: string) => `a[href="${link}"]`,
    pageTitle: (title: string) =>
      `h3[data-testid="dashboard-widget-card--title"]:contains("${title}")`,
    pdfPotenialRevenueTitle: '#potential_revenue h3',
    pdfPotenialRevenueShortDesc:
      '#potential_revenue [data-testid="dashboard-widget-card--subtitle"]'
  },

  /**
   * Widgets date labels
   */
  widgetsDateLabel: {
    deniedClaimByTop5PayerDateLabel:
      'div[data-testid="denied_claims_expanded_widget"] div[data-testid="dashboard-widget-card--subtitle"]',
    top5DenialCodesByTotalAmountDateLabel:
      'div[data-testid="denial_codes_widget"] div[data-testid="dashboard-widget-card--subtitle"]',
    top5DenialCodesByPayerDateLabel:
      'div[data-testid="denial_codes_by_payer_widget"] div[data-testid="dashboard-widget-card--subtitle"]',
    potenialRevenueDateLabel:
      'div[data-testid="potential_revenue_widget"] div[data-testid="dashboard-widget-card--subtitle"]',
    revenueRecollectionRateDateLabel:
      'div[data-testid="revenue_recollection_rate_widget"] div[data-testid="dashboard-widget-card--subtitle"]',
    accountReceivableDateLabel:
      'div[data-testid="accounts_receivable_widget"] div[data-testid="dashboard-widget-card--subtitle"]',
    writeOffRatioDateLabel:
      'div[data-testid="write_off_ratio_widget"] div[data-testid="dashboard-widget-card--subtitle"]'
  }
} as const

export type DashboardPageSelectors = typeof DashboardPage
