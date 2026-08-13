/**
 * Dashboard Route Selectors
 */
export const DashboardRouteSelectors = {
  /** Root container for the dashboard route */
  container: 'dashboard-route',

  /** Page content container */
  pageContent: 'dashboard-route--page-content',

  /** Dashboard tools section (date range picker, etc.) */
  tools: 'dashboard-route--tools',

  /** Dashboard areas (welcome, overview, performance) */
  areas: {
    /** Welcome area container */
    welcome: 'welcome_area',
    /** Overview area container */
    overview: 'overview_area',
    /** Performance area container */
    performance: 'performance_area'
  },

  /** Dashboard widgets */
  widgets: {
    /** Welcome widget */
    welcome: {
      /** Widget container */
      container: 'welcome_widget',
      /** Welcome message card container */
      card: 'dashboard-overview-route--welcome-card',
      /** Welcome message card content container */
      cardContent: 'welcome-card-content',
      /** Welcome message card content scenarios */
      cardContentScenarios: {
        noEhrConnection: 'welcome-card-content--no_ehr_connection',
        highestClaim: 'welcome-card-content--highest_claim',
        servicesDenial: 'welcome-card-content--services_denial',
        highestService: 'welcome-card-content--highest_service',
        highConfidenceClaims: 'welcome-card-content--high_confidence_claims',
        loading: 'welcome-card-content--loading'
      },
      /** Welcome message title */
      messageTitle: 'welcome-message-title',
      /** Welcome message title skeleton loader */
      messageTitleSkeleton: 'welcome-message-title-skeleton',
      /** Welcome message description */
      messageDescription: 'welcome-message-description',
      /** Potential revenue label */
      potentialRevenueLabel:
        'dashboard-overview-route--welcome-potential-revenue-label',
      /** Potential revenue tooltip popover trigger */
      potentialRevenueTooltipTrigger:
        'potential-revenue-tooltip-popover-trigger',
      /** Potential revenue selected date range factoid */
      potentialRevenueCurrentPeriod:
        'welcome-widget--potential-revenue-current-period',
      /** Potential revenue last year factoid */
      potentialRevenueLastYear: 'welcome-widget--potential-revenue-last-year',
      /** Button actions */
      buttonActions: {
        /** Add EHR connection button (shown in no_ehr_connection scenario) */
        addEhrConnection: 'welcome-button--add-ehr-connection',
        /** Go to claim button (shown when a specific claim is available) */
        goToClaim: 'welcome-button--go-to-claim',
        /** View claims button (shown for general claims viewing, e.g. high_confidence_claims) */
        viewClaims: 'welcome-button--view-claims',
        /** View services button (shown for services_denial scenario, pre-filtered by CARC code) */
        viewServices: 'welcome-button--view-services'
      }
    },
    /** Potential revenue KPI widget */
    potentialRevenue: {
      /** Widget container */
      container: 'potential_revenue_widget',
      /** Main factoid */
      mainFactoid: 'potential-revenue-widget--main-factoid'
    },
    /** Denied claims KPI widget */
    deniedClaims: {
      /** Widget container */
      container: 'denied_claims_widget',
      /** Main factoid */
      mainFactoid: 'denied-claims-widget--main-factoid'
    },
    /** Revenue recollection rate KPI widget */
    revenueRecollectionRate: {
      /** Widget container */
      container: 'revenue_recollection_rate_widget',
      /** Main factoid */
      mainFactoid: 'revenue-recollection-rate-widget--main-factoid'
    },
    /** Accounts receivable KPI widget */
    accountsReceivable: {
      /** Widget container */
      container: 'accounts_receivable_widget',
      /** Main factoid */
      mainFactoid: 'accounts-receivable-widget--main-factoid'
    },
    /** Write-off ratio KPI widget */
    writeOffRatio: {
      /** Widget container */
      container: 'write_off_ratio_widget',
      /** Main factoid */
      mainFactoid: 'write-off-ratio-widget--main-factoid'
    },
    /** Denial codes bar chart widget */
    denialCodes: {
      /** Widget container */
      container: 'denial_codes_widget',
      /** Total amount factoid (print mode) */
      totalAmount: 'denial-codes-widget--total-amount',
      /** Total count factoid (print mode) */
      totalCount: 'denial-codes-widget--total-count'
    },
    /** Denial codes by payer stacked bar chart widget */
    denialCodesByPayer: {
      /** Widget container */
      container: 'denial_codes_by_payer_widget'
    },
    /** Denied claims expanded widget */
    deniedClaimsExpanded: {
      /** Widget container */
      container: 'denied_claims_expanded_widget'
    },
    /** Top payers widget */
    topPayers: {
      /** Widget container */
      container: 'top_payers_widget'
    }
  }
} as const
