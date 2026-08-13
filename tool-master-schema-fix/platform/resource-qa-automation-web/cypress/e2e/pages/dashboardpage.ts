import { TestSelectors } from '@/library-common-resources/testing'
import { buildDateFilterLabels, formatTodayMMMdy } from '../utils/dateUtils'
import APIHelper from '../utils/apihelper'

const apiHelper = new APIHelper()

class DashboardPage {
  private actualDateText: string = ''
  private accountReceivableInDaysText: string = ''
  private writeOffRatioInDaysText: string = ''
  private url = Cypress.expose('APP_URL')

  visit() {
    cy.visit(this.url)
  }

  clickDashboardLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'side-menu-dashboard']
    ]).click()
  }

  verifyPageLoaded() {
    cy.url().should('include', '/dashboard')
    cy.waitForAuthRedirectHandoff({ timeout: 30000 })
    cy.getFromSelectors(
      [
        [
          TestSelectors.webapp.PageContentSelectors.container,
          TestSelectors.pages.DashboardRouteSelectors.pageContent
        ]
      ],
      { timeout: 30000 }
    ).should('be.visible')
  }

  verifyBreadcrumbVisible() {
    cy.getFromSelectors([
      [TestSelectors.components.BreadcrumbsSelectors.page, 'breadcrumb-0']
    ]).should('be.visible')
  }

  verifyBreadcrumbVisibleafterscroll() {
    cy.scrollTo('bottom', { ensureScrollable: false })
    cy.getFromSelectors([
      [TestSelectors.components.BreadcrumbsSelectors.page, 'breadcrumb-0']
    ]).should('be.visible')
  }

  verifyRecommendedActionsTabUrl() {
    cy.url().should('include', '/dashboard/recommended-actions')
  }

  applyDateFilter(dateRange: string) {
    cy.getFromSelectors([
      TestSelectors.components.DatePickerSelectors.rangeSelector.selectTrigger
    ]).click()
    cy.get('div[data-selection-mode="single"]')
      .filter((_, el) => el.textContent.includes(dateRange))
      .click()
  }

  verifySavingsInLastYearVisible() {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.DashboardFactoidSelectors.container,
        'welcome-widget--potential-revenue-last-year'
      ],
      TestSelectors.webapp.DashboardFactoidSelectors.details
    ]).should('be.visible')
  }

  veifyViewSerivceButton() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'welcome-button--view-services']
    ]).should('be.visible')
  }

  verifyGrettingTextVisible() {
    cy.fixture('runtime/user.json').then((userData: { name: string }) => {
      const message = 'Welcome, ' + userData.name + '!'

      cy.getFromSelectors([
        [TestSelectors.components.TypographySelectors.heading.root, 'welcome-message-title']
      ])
        .should('be.visible')
        .and('have.text', message)
    })
  }

  verifyPotenialRevenueDetectedTextVisible(tileMessage: string) {
    cy.getFromSelectors([
      [
        TestSelectors.components.TypographySelectors.heading.root,
        'dashboard-overview-route--welcome-potential-revenue-label'
      ]
    ])
      .should('be.visible')
      .and('have.text', tileMessage)
  }

  verifyPotenialRevenueDetectMatrics() {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.DashboardFactoidSelectors.container,
        'welcome-widget--potential-revenue-current-period'
      ],
      TestSelectors.webapp.DashboardFactoidSelectors.details
    ]).should('be.visible')
    cy.getFromSelectors([
      [
        TestSelectors.webapp.DashboardFactoidSelectors.container,
        'welcome-widget--potential-revenue-last-year'
      ],
      TestSelectors.webapp.DashboardFactoidSelectors.details
    ]).should('be.visible')
  }

  verifyLastYearSavingTextVisible(lastYearText: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.DashboardFactoidSelectors.container,
        'welcome-widget--potential-revenue-last-year'
      ],
      TestSelectors.webapp.DashboardFactoidSelectors.details
    ]).should('have.text', lastYearText)
  }

  throttleNetwork() {
    cy.intercept('**/api/**', req => {
      req.on('response', res => {
        res.setDelay(2000)
      })
    })
  }

  shimmerLoadingPlaceholder() {
    cy.get('.ailds-loader').should('exist')
  }

  scrollToBottom() {
    cy.scrollTo('bottom')
  }

  dataFailedToLoadInOverview() {
    const endpoints = [
      '**/api/kpi/potential_revenue**',
      '**/api/kpi/denied_claims**',
      '**/api/kpi/revenue_recollection_rate**',
      '**/api/kpi/accounts_receivable**',
      '**/api/kpi/write_off_ratio**'
    ]
    endpoints.forEach(url => {
      cy.intercept(url, { statusCode: 500, body: {} })
    })
  }

  verifyErrorMessage() {
    cy.getFromSelectors([TestSelectors.webapp.NoDataAvailableSelectors.container])
      .scrollIntoView()
      .should('be.visible')
  }

  clickConfigLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'side-menu-config']
    ]).click()
  }

  clickEHRConnectionLink() {
    cy.getFromSelectors([
      [TestSelectors.components.LinkSelectors.container, 'side-menu-ehr-connection']
    ]).click()
  }

  clickOnKabobMenu() {
    cy.openBasicMenuTrigger([[TestSelectors.components.MenuSelectors.basic.trigger, 'Menu']])
  }

  clickOnPdfOption() {
    cy.intercept('POST', '**/api/export/pdf**').as('getItems')
    cy.getFromSelectors([TestSelectors.webapp.DashboardToolsSelectors.menu.export.pdfLabel]).click()
    cy.wait('@getItems').its('response.statusCode').should('eq', 200)
  }

  verifyToastMessage(successMessage: string) {
    cy.getFromSelectors([TestSelectors.components.ToastSelectors.title])
      .should('be.visible')
      .and('contain.text', successMessage)
  }

  visitPage(endPoint: string) {
    cy.visit(`${this.url}/${endPoint}`)
  }

  verifyPdfReportTitle(title: string) {
    cy.getFromSelectors([TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.title])
      .should('be.visible')
      .and('have.text', title)
  }

  getTextFromDashboard(): Cypress.Chainable<string> {
    return cy
      .getFromSelectors([TestSelectors.components.DatePickerSelectors.rangeSelector.selectTrigger])
      .should('be.visible')
      .invoke('text')
      .then(text => {
        this.actualDateText = text.trim()
        console.log('Actual value is: ' + this.actualDateText)
        return this.actualDateText
      })
  }

  getDateRangeTextFromPdf(): Cypress.Chainable<string> {
    return cy
      .getFromSelectors([TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.dateRange])
      .should('be.visible')
      .invoke('text')
      .then(text => {
        const trimmedText = text.trim()
        const [dateRange] = trimmedText.split(',')

        return dateRange
      })
  }

  validateTitleInPdf() {
    cy.wait(200)
    cy.log(`Actual Date Text: ${this.actualDateText}`)

    let expectedDateText: string

    this.getDateRangeTextFromPdf().then(text => {
      expectedDateText = text
      cy.wrap(this.actualDateText).should('include', expectedDateText)
    })
  }

  verifyGeneratedByEmailText() {
    cy.fixture('runtime/user.json').then((userData: { email: string }) => {
      cy.getFromSelectors([
        TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.generatedBy.value
      ])
        .should('be.visible')
        .and('contain.text', userData.email)
    })
  }

  verifyGeneratedDateInPdf(date: Date = new Date()) {
    const formatter = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })

    const formattedDate = formatter.format(date)

    cy.getFromSelectors([
      TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.createdDate.value
    ]).should('have.text', formattedDate)
  }

  verifyOrganizationsLabel() {
    cy.getFromSelectors([
      TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.organizations.label
    ]).should('be.visible')
  }

  verifyCompanyUrl(url: string) {
    cy.getFromSelectors([TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.websiteUrl])
      .should('be.visible')
      .and('have.text', url)
  }

  verifyTableOfContentText(title: string) {
    cy.getFromSelectors([TestSelectors.pages.DashboardPrintRouteSelectors.tocPage.title])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyCoverPageAtTop() {
    cy.getFromSelectors([TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.title]).should(
      'be.visible'
    )
    cy.getFromSelectors([TestSelectors.components.PoweredByLogoSelectors.svg]).should('be.visible')
  }

  verifyPoweredByLogo() {
    cy.getFromSelectors([TestSelectors.components.PoweredByLogoSelectors.svg]).should('be.visible')
  }

  verifyCoverFooterIsNotVisible() {
    cy.get('#cover div.print-footer').should('not.exist')
  }

  verifyCoverHeaderIsNotVisible() {
    cy.get('#cover div.print-header').should('not.exist')
  }

  verifyTableOfContentPageAfterCoverPaage() {
    cy.get('#cover + .print\\:break-after-all + #toc').should('be.visible')
  }

  verifyPageIndexForFooter(startpageNumber: string) {
    cy.get('.print\\:break-after-all')
      .its('length')
      .then(endPageNumber => {
        apiHelper.logToPipeline(`end page number count is: ${endPageNumber}`)

        const expectedText = `Page ${startpageNumber} of ${endPageNumber}`

        cy.getFromSelectors([
          TestSelectors.pages.DashboardPrintRouteSelectors.printPage.footer.pageNumber
        ])
          .contains(expectedText)
          .should('be.visible')
      })
  }

  verifyTocHeaderIsNotVisible() {
    cy.get('#toc div.print-header').should('not.exist')
  }

  verifyTocFooterIsVisible() {
    cy.getFromSelectors([
      [TestSelectors.pages.DashboardPrintRouteSelectors.printPage.container, 'toc'],
      TestSelectors.pages.DashboardPrintRouteSelectors.printPage.footer.container
    ]).should('be.visible')
  }

  verifyRevenueRecoveryTile(title: string) {
    cy.get('[data-testid="welcome-card-content"] h2')
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', title)
  }

  verifyRecollectionRateTitle(title: string) {
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'revenue_recollection_rate_widget'
      ],
      TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.title
    ])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyShortDesc(title: string) {
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'revenue_recollection_rate_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyTotalRevenueCollectedLabel() {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.DashboardKPIWidgetSelectors.mainFactoid,
        'revenue_recollection_rate_widget'
      ],
      TestSelectors.webapp.DashboardFactoidSelectors.fact
    ]).should('be.visible')
  }

  verifyTableOfContentLinkClickable(link: string) {
    cy.get(`a[href="${link}"]`).should('be.visible')
  }

  clickOnLinkFromTableOfContentPage(link: string) {
    cy.get(`a[href="${link}"]`).should('be.visible').click()
  }

  validatePageTitleInPdf(title: string) {
    cy.get(`h3[data-testid="dashboard-widget-card--title"]:contains("${title}")`).should(
      'be.visible'
    )
  }

  verifyPotenialRevenueTitleTextInPdf(tileMessage: string) {
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'potential_revenue_widget'
      ],
      TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.title
    ])
      .should('be.visible')
      .and('have.text', tileMessage)
  }

  verifyShortDescPotenialRevenueTitleInPdf(shortDesc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'potential_revenue_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .should('be.visible')
      .and('have.text', shortDesc)
  }

  verifyRevenueRecoveryMatricTextInPdf(shortDesc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors.groupLabel,
        'breakdown-group-0-first_pass_resolution_rate'
      ]
    ])
      .should('be.visible')
      .and('contain.text', shortDesc)
  }

  verifyAccountReceivableHeader(title: string) {
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'accounts_receivable_widget'
      ],
      TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.title
    ])
      .should('be.visible')
      .and('have.text', title)
  }

  verifyAccountReceivableShortDesc(desc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'accounts_receivable_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .should('be.visible')
      .and('have.text', desc)
  }

  getAccountReceivableMainMatricLDashboard(): Cypress.Chainable<string> {
    cy.wait(2000) //Filter apply take time. So, given the static wait
    return cy
      .getFromSelectors([
        [
          TestSelectors.webapp.DashboardKPIWidgetSelectors.mainFactoid,
          'accounts_receivable_widget'
        ],
        TestSelectors.webapp.DashboardFactoidSelectors.fact
      ])
      .scrollIntoView()
      .should('be.visible')
      .invoke('text')
      .then(text => {
        this.accountReceivableInDaysText = text
        return text
      })
  }

  getWriteOffRatioMainMatricDashboard(): Cypress.Chainable<string> {
    cy.wait(2000) //Filter apply take time. So, given the static wait
    return cy
      .getFromSelectors([
        [TestSelectors.webapp.DashboardKPIWidgetSelectors.mainFactoid, 'write_off_ratio_widget'],
        TestSelectors.webapp.DashboardFactoidSelectors.fact
      ])
      .scrollIntoView()
      .should('be.visible')
      .invoke('text')
      .then(text => {
        this.writeOffRatioInDaysText = text
        return text
      })
  }

  VerifyMainMatricValueWithDashboard() {
    cy.getFromSelectors([
      [TestSelectors.webapp.DashboardKPIWidgetSelectors.mainFactoid, 'accounts_receivable_widget'],
      TestSelectors.webapp.DashboardFactoidSelectors.fact
    ])
      .should('be.visible')
      .and('contain.text', this.accountReceivableInDaysText.replace(' days', ''))
  }

  VerifyWriteOffMainMatricValueWithDashboard() {
    cy.getFromSelectors([
      [TestSelectors.webapp.DashboardKPIWidgetSelectors.mainFactoid, 'write_off_ratio_widget'],
      TestSelectors.webapp.DashboardFactoidSelectors.fact
    ])
      .should('be.visible')
      .and('contain.text', this.writeOffRatioInDaysText)
  }

  verifyAgingBucketLabel(label: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors.groupLabel,
        'breakdown-group-0-aging_buckets'
      ]
    ])
      .should('be.visible')
      .and('have.text', label)
  }

  verifyAgingBucketValue(value: string) {
    cy.getFromSelectors([
      [
        TestSelectors.webapp.DashboardKPIPrintPayerBreakdownSelectors.dataItemKey,
        `breakdown-group-0-aging_buckets--${value}`
      ]
    ]).should('be.visible')
  }

  verifyWriteOddRatioHeader(header: string) {
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'write_off_ratio_widget'
      ],
      TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.title
    ])
      .should('be.visible')
      .and('have.text', header)
  }

  verifyWriteOddRatioShortDesc(shortDesc: string) {
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'write_off_ratio_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .should('be.visible')
      .and('have.text', shortDesc)
  }

  verifyDateFilterApplied(dateRange: string) {
    cy.getFromSelectors([TestSelectors.components.DatePickerSelectors.rangeSelector.selectTrigger])
      .should('be.visible')
      .contains(dateRange)
  }

  verifyDateFilterOptions(dateRange: string) {
    cy.getFromSelectors([
      TestSelectors.components.DatePickerSelectors.rangeSelector.selectTrigger
    ]).click()
    cy.get('div[data-selection-mode="single"]')
      .filter((_, el) => el.textContent.includes(dateRange))
      .should('have.length.greaterThan', 0)
  }

  assertDateFilterOptionsCompact() {
    const normalize = (s: string) =>
      s
        .replace(/\p{Dash_Punctuation}/gu, '-')
        .replace(/\s+/g, ' ')
        .replace(/\b0([1-9])\b/g, '$1')
        .trim()

    cy.getFromSelectors([
      TestSelectors.components.DatePickerSelectors.rangeSelector.selectTrigger
    ]).click()
    const dateFilter = 'div[data-selection-mode="single"]'

    cy.then(() => buildDateFilterLabels()).then(labels => {
      const expected = [
        labels.last7,
        labels.currMonth,
        labels.lastMonth,
        labels.currentQuarter,
        labels.lastQuarter
      ].map(normalize)

      cy.get(dateFilter)
        .then($els => $els.toArray().map(el => normalize(el.textContent ?? '')))
        .then(actual => {
          expect(actual).to.include.members(expected)
        })
    })
  }

  selectTodayFromDatePicker() {
    const date = cy.get('div[data-testid="date-picker-content-popover"] [data-today="true"]')
    date.click()
    date.click() //double click is not working due to that added one more time click.
  }

  verifyTodayFilterApplied() {
    const today = formatTodayMMMdy()
    cy.getFromSelectors([
      TestSelectors.webapp.DashboardToolsSelectors.container,
      TestSelectors.components.DatePickerSelectors.basicDateRangePicker.container,
      TestSelectors.components.DatePickerSelectors.customRangeSelector.selectTrigger
    ])
      .should('be.visible')
      .contains(new RegExp(`^${Cypress._.escapeRegExp(today)}$`))
  }

  verifyWidgetsDateLabel(desc: string) {
    cy.wait(2000) //Added static wait because label is taking time to rendered on UI.
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'denied_claims_expanded_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'denial_codes_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'denial_codes_by_payer_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'potential_revenue_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'revenue_recollection_rate_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'accounts_receivable_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
    cy.getFromSelectors([
      [
        TestSelectors.pages.DashboardPrintRouteSelectors.printPage.widgets.card,
        'write_off_ratio_widget'
      ],
      TestSelectors.webapp.DashboardWidgetCardSelectors.subtitle
    ])
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
  }

  waitForFilterToBeApply() {
    cy.wait(3000)
  }
}

export default DashboardPage
