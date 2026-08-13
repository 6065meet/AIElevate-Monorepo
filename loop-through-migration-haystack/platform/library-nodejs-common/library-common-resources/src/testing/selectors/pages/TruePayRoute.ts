/**
 * True Pay Route Selectors
 * Selectors for the main TruePay route with tabs navigation
 */
export const TruePayRouteSelectors = {
  /** Root container for TruePay route testid-key */
  containerKey: 'true-pay-route',

  /** Tabs Section */
  tabs: {
    /** Tab list container testid-key */
    tabListKey: 'true-pay-route--tab-list',

    /** Individual tabs testid-keys */
    standardChargesTabKey: 'true-pay-route--standard-charges-tab',
    contractsTabKey: 'true-pay-route--contracts-tab',
    payersTabKey: 'true-pay-route--payers-tab'
  },

  /** No Access Alert */
  noAccess: {
    /** No access alert container testid-key */
    containerKey: 'true-pay-route--no-access',

    /** Alert header testid-key */
    headerKey: 'true-pay-route--no-access-header',

    /** Alert message testid-key */
    messageKey: 'true-pay-route--no-access-message'
  }
} as const
