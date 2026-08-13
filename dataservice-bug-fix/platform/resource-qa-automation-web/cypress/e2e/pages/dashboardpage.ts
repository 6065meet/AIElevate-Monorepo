import { LegacyTestSelectors } from '@/library-common-resources/testing/legacySelectors'
import { buildDateFilterLabels, formatTodayMMMdy } from '../../support/dateUtils'
import { TestSelectors } from '@/library-common-resources/testing'

const pageSelectors = LegacyTestSelectors.pages.Dashboard

class DashboardPage {
  private url = Cypress.env('baseUrl')
  private actualDateText: string
  private accountReceivableInDaysText: string
  private writeOffRatioInDaysText: string

  visit() {
    cy.visit(this.url)
  }

  clickDashboardLink() {
    cy.get(pageSelectors.navigation.dashboardLink).click()
  }

  verifyPageLoaded() {
    cy.url().should('include', '/dashboard')
  }

   verifyBreadcrumbVisible() {
    cy.getFromSelectors([
      TestSelectors.components.BreadcrumbsSelectors.link
    ]).should('be.visible')
  }

  verifyBreadcrumbVisibleafterscroll() {
    cy.scrollTo('bottom', { ensureScrollable: false })
    cy.getFromSelectors([
      TestSelectors.components.BreadcrumbsSelectors.collapsible.container,
      TestSelectors.components.BreadcrumbsSelectors.link
    ]).should('be.visible')
  }

  verifyRecommendedActionsTabUrl() {
    cy.url().should('include', '/dashboard/recommended-actions')
  }

  verifyOverviewCardVisible() {
    cy.get(pageSelectors.overview.overviewCard).should('be.visible')
  }

  verifyWelcomeTileVisible() {
    cy.get(pageSelectors.overview.welcomeTile).should('be.visible')
  }

  verifySavingsTileVisible() {
    cy.get(pageSelectors.overview.savingsTile).should('be.visible')
  }

  applyDateFilter(dateRange: string) {
    cy.get(pageSelectors.filters.dateSelectorDropdown).click()
    cy.get(pageSelectors.filters.dateFilter)
      .filter((_, el) => el.textContent.includes(dateRange))
      .click()
  }

  verifySavingsInLastYearVisible() {
    cy.get(pageSelectors.overview.savingInLastYear).should('be.visible')
  }

  veifyGoToClaimButton() {
    cy.get(pageSelectors.overview.goToClaimButton).should('be.visible')
  }

  verifyGrettingTextVisible(grettingMessage: string) {
    cy.get(pageSelectors.overview.grettingText)
      .should('be.visible')
      .and('have.text', grettingMessage)
  }

  verifyPotenialRevenueDetectedTextVisible(tileMessage: string) {
    cy.get(pageSelectors.revenue.potenialRevenueTile)
      .should('be.visible')
      .and('have.text', tileMessage)
  }

  verifyPotenialRevenueDetectMatrics() {
    cy.get(pageSelectors.revenue.potenialRevenueTileLastMonth).should('be.visible')
    cy.get(pageSelectors.revenue.potenialRevenueTileLastYear).should('be.visible')
  }

  verifyLastYearSavingTextVisible(lastYearText: string) {
    cy.get(pageSelectors.overview.lastYearSavingText).should('have.text', lastYearText)
  }

  verifyOverviewMetricVisible() {
    cy.get(pageSelectors.charts.overviewSvgImages).first().scrollIntoView().should('be.visible')
  }

  verifyPerformanceMetricVisible() {
    cy.get(pageSelectors.charts.perfromanceSvgImages).first().scrollIntoView().should('be.visible')
  }

  throttleNetwork() {
    cy.intercept('**/api/**', req => {
      req.on('response', res => {
        res.setDelay(2000)
      })
    })
  }

  shimmerLoadingPlaceholder() {
    cy.get(pageSelectors.loading.shimmerLoading).should('exist')
  }

  scrollToBottom() {
    cy.scrollTo('bottom')
  }

  dataFailedToLoadInOverview() {
    cy.intercept('**/api/kpi/potential_revenue**', {
      statusCode: 500,
      body: {}
    }).as('failedOverviewLoad')
  }

  verifyErrorMessage() {
    cy.get(pageSelectors.messages.errorMessage).scrollIntoView().should('exist')
  }

  verifyPerformanceTabVisible() {
    cy.get(pageSelectors.performance.performanceTab).contains('Performance').should('be.visible')
  }

  clickConfigLink() {
    cy.get(pageSelectors.navigation.configLink).click()
  }

  verifyConfigLinkVisible() {
    cy.get(pageSelectors.navigation.configLink).should('be.visible')
  }

  clickEHRConnectionLink() {
    cy.get(pageSelectors.navigation.ehrConnectionLink).click()
  }

  verifyEHRConnectionLinkVisible() {
    cy.get(pageSelectors.navigation.ehrConnectionLink).should('be.visible')
  }

  verifyEHRConnectionPage() {
    cy.url().should('include', '/ehr-connection')
  }

  verifyDashboardLinkVisible() {
    cy.get(pageSelectors.navigation.dashboardLink).should('be.visible')
  }

  clickOnKabobMenu() {
    cy.get(pageSelectors.menu.kabobMenu).click()
  }

  clickOnPdfOption(menuName: string) {
    cy.intercept('POST', '**/api/export/pdf**').as('getItems')
    cy.get(pageSelectors.menu.menuItem(menuName)).click()
    cy.wait('@getItems').its('response.statusCode').should('eq', 200)
  }

  verifyToastMessage(successMessage: string) {
    cy.get(pageSelectors.messages.toastMessageLabel)
      .should('be.visible')
      .and('contain.text', successMessage)
  }

  visitPage() {
    cy.visit('https://app.test-env.eng.ailevate.com/dashboard?print=true')
  }

  verifyPdfReportTitle(title: string) {
    cy.get(pageSelectors.pdf.pdfReportTitle).should('be.visible').and('have.text', title)
  }

  getTextFromDashboard(): Cypress.Chainable<string> {
    return cy
      .get(pageSelectors.filters.dateRangFilterText)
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
      .get(pageSelectors.pdf.datRangePdfText)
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

  verifyGeneratedByEmailText(email: string) {
    cy.get(pageSelectors.pdf.generatedByEmaiText).should('be.visible').and('contain.text', email)
  }

  verifyGeneratedDateInPdf(date: Date = new Date()) {
    const formatter = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })

    const formattedDate = formatter.format(date)

    cy.get(pageSelectors.pdf.creartedDateInPdf).should('have.text', formattedDate)
  }

  verifyOrganizationsLabel() {
    cy.get(pageSelectors.pdf.orgnizationLabelInPdf).should('be.visible')
  }

  verifyCompanyUrl(url: string) {
    cy.get(pageSelectors.pdf.companyUrlInPdf).should('be.visible').and('have.text', url)
  }

  verifyTableOfContentText(title: string) {
    cy.get(pageSelectors.pdf.tableOfContentInPdf).should('be.visible').and('have.text', title)
  }

  verifyCoverPageAtTop() {
    cy.get(pageSelectors.pdf.pdfReportTitle).should('be.visible')
    cy.get(pageSelectors.pdf.coverLogo).should('be.visible')
  }

  verifyPoweredByLogo() {
    cy.get(pageSelectors.pdf.poweredByLogo).should('be.visible')
  }

  verifyCoverFooterIsNotVisible() {
    cy.get(pageSelectors.pdf.coverFooter).should('not.exist')
  }

  verifyCoverHeaderIsNotVisible() {
    cy.get(pageSelectors.pdf.coverHeader).should('not.exist')
  }

  verifyTableOfContentPageAfterCoverPaage() {
    cy.get(pageSelectors.pdf.tableOfContentPage).should('be.visible')
  }

  verifyPageIndexForFooter(startpageNumber: string, endPageNumber: string) {
    cy.get(pageSelectors.pdf.footerPagination(startpageNumber, endPageNumber)).should('be.visible')
  }

  verifyTocHeaderIsNotVisible() {
    cy.get(pageSelectors.pdf.tocHeader).should('not.exist')
  }

  verifyTocFooterIsVisible() {
    cy.get(pageSelectors.pdf.tocFooter).should('be.visible')
  }

  verifyRevenueRecoveryTile(title: string) {
    cy.get(pageSelectors.revenue.revenueRecoveryTile).should('be.visible').and('have.text', title)
  }

  verifyRecollectionRateTitle(title: string) {
    cy.get(pageSelectors.revenue.revenuRecollectionRateTitle)
      .should('be.visible')
      .and('have.text', title)
  }

  verifyShortDesc(title: string) {
    cy.get(pageSelectors.revenue.shortDesc).should('be.visible').and('have.text', title)
  }

  verifyTotalRevenueCollectedLabel() {
    cy.get(pageSelectors.revenue.totalRevenueCollectedLabel).should('be.visible')
  }

  verifyDateInterval(locator: string) {
    const expectedGapDays = 3

    const parseLabel = (s: string) => {
      const trimmed = s.trim()
      const parts = trimmed.split('/')
      expect(parts.length, `bad date format: "${trimmed}"`).to.equal(2)
      const m = Number(parts[0])
      const d = Number(parts[1])
      expect(Number.isInteger(m) && m >= 1 && m <= 12, `invalid month in "${trimmed}"`).to.be.true
      expect(Number.isInteger(d) && d >= 1 && d <= 31, `invalid day in "${trimmed}"`).to.be.true
      return { m, d, raw: trimmed }
    }

    cy.get(locator).should($els => {
      const labels = [...$els].map(el => (el.textContent || '').trim()).filter(Boolean)
      expect(labels.length, 'at least two date labels').to.be.greaterThan(1)

      const parts = labels.map(parseLabel)

      // infer year across wrap
      let currentYear = new Date().getUTCFullYear()
      let prevMonth = parts[0].m
      const dates = parts.map(({ m, d, raw }, idx) => {
        if (idx > 0 && m < prevMonth) currentYear += 1
        prevMonth = m
        const dt = new Date(Date.UTC(currentYear, m - 1, d))
        expect(!Number.isNaN(dt.getTime()), `invalid Date from "${raw}"`).to.be.true
        return { dt, raw }
      })

      for (let i = 1; i < dates.length; i++) {
        const gapDays = (dates[i].dt.getTime() - dates[i - 1].dt.getTime()) / (1000 * 60 * 60 * 24)
        const rounded = Math.round(gapDays)
        expect(rounded, `${dates[i - 1].raw} -> ${dates[i].raw} gap`).to.equal(expectedGapDays)
      }
    })
  }

  verifyRevenuRecollectionChartXAxisLabel(axisText: string) {
    cy.get(pageSelectors.revenue.revenueRecollectionXAxis)
      .should('be.visible')
      .and('have.text', axisText)
  }

  verifyYAxisLabel() {
    cy.get(pageSelectors.revenue.recollectionRateYAxis).should('be.visible')
  }

  verifyTableOfContentLinkClickable(link: string) {
    cy.get(pageSelectors.pdf.tableOfContentLink(link)).should('be.visible')
  }

  clickOnLinkFromTableOfContentPage(link: string) {
    cy.get(pageSelectors.pdf.tableOfContentLink(link)).should('be.visible').click()
  }

  validatePageTitleInPdf(title: string) {
    cy.get(pageSelectors.pdf.pageTitle(title)).should('be.visible')
  }

  verifyPotenialRevenueTitleTextInPdf(tileMessage: string) {
    cy.get(pageSelectors.pdf.pdfPotenialRevenueTitle)
      .should('be.visible')
      .and('have.text', tileMessage)
  }

  verifyShortDescPotenialRevenueTitleInPdf(shortDesc: string) {
    cy.get(pageSelectors.pdf.pdfPotenialRevenueShortDesc)
      .should('be.visible')
      .and('have.text', shortDesc)
  }

  verifyRevenueRecoveryMatricTextInPdf(shortDesc: string) {
    cy.get(pageSelectors.revenue.revenueRecollectionMatricTextInPdf)
      .should('be.visible')
      .and('contain.text', shortDesc)
  }

  verifyAccountReceivableHeader(title: string) {
    cy.get(pageSelectors.accountsReceivable.accountReceivableHeaderLabel)
      .should('be.visible')
      .and('have.text', title)
  }

  verifyAccountReceivableShortDesc(desc: string) {
    cy.get(pageSelectors.widgetsDateLabel.accountReceivableDateLabel)
      .should('be.visible')
      .and('have.text', desc)
  }

  verifyAccountReceivableDateInterval() {
    this.verifyDateInterval(pageSelectors.accountsReceivable.accountReceivableDateInterval)
  }

  verifyRevenueRecoveryDateInterval() {
    this.verifyDateInterval(pageSelectors.revenue.dateInterval)
  }

  verifyWriteOffRatioDateInterval() {
    this.verifyDateInterval(pageSelectors.writeOffRatio.writeOffRatioDateInterval)
  }

  getAccountReceivableMainMatricLDashboard(): Cypress.Chainable<string> {
    cy.wait(2000) //Filter apply take time. So, given the static wait
    return cy
      .get(pageSelectors.accountsReceivable.accountReceivableMainMatricLabel)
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
      .get(pageSelectors.writeOffRatio.writeOffRatioMainMatricLabel)
      .scrollIntoView()
      .should('be.visible')
      .invoke('text')
      .then(text => {
        this.writeOffRatioInDaysText = text
        return text
      })
  }

  VerifyMainMatricValueWithDashboard() {
    cy.get(pageSelectors.accountsReceivable.accountReceivableMainMatricLabelInPdf)
      .should('be.visible')
      .and('contain.text', this.accountReceivableInDaysText.replace(' days', ''))
  }

  VerifyWriteOffMainMatricValueWithDashboard() {
    cy.get(pageSelectors.writeOffRatio.writeOffRatioMainMatricLabelInPdf)
      .should('be.visible')
      .and('contain.text', this.writeOffRatioInDaysText)
  }

  verifyAgingBucketLabel(label: string) {
    cy.get(pageSelectors.accountsReceivable.agingBucketLabel)
      .should('be.visible')
      .and('have.text', label)
  }

  verifyAgingBucketValue(value: string) {
    cy.get(pageSelectors.accountsReceivable.agingBucketValue(value))
      .should('be.visible')
      .and('have.text', value)
  }

  verifyWriteOddRatioHeader(header: string) {
    cy.get(pageSelectors.writeOffRatio.writeOffRatioHeader)
      .should('be.visible')
      .and('have.text', header)
  }

  verifyWriteOddRatioShortDesc(shortDesc: string) {
    cy.get(pageSelectors.writeOffRatio.writeOffRatioDesc)
      .should('be.visible')
      .and('have.text', shortDesc)
  }

  verifyDateFilterApplied(dateRange: string) {
    cy.get(pageSelectors.filters.dateSelectorDropdown).should('be.visible').contains(dateRange)
  }

  verifyDateFilterOptions(dateRange: string) {
    cy.get(pageSelectors.filters.dateSelectorDropdown).click()
    cy.get(pageSelectors.filters.dateFilter).filter((_, el) => el.textContent.includes(dateRange))
  }

  assertDateFilterOptionsCompact() {
    const normalize = (s: string) =>
      s
        .replace(/\p{Dash_Punctuation}/gu, '-')
        .replace(/\s+/g, ' ')
        .replace(/\b0([1-9])\b/g, '$1')
        .trim()

    cy.get(pageSelectors.filters.dateSelectorDropdown).click()
    const dateFilter = pageSelectors.filters.dateFilter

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
    const date = cy.get(pageSelectors.filters.customDateForToday)
    date.click()
    date.click() //double click is not working due to that added one more time click.
  }

  verifyTodayFilterApplied() {
    const today = formatTodayMMMdy()
    cy.get(pageSelectors.filters.dateSelectorDropdown)
      .should('be.visible')
      .contains(new RegExp(`^${Cypress._.escapeRegExp(today)}$`))
  }

  verifyWidgetsDateLabel(desc: string) {
    cy.wait(2000) //Added static wait because label is taking time to rendered on UI.
    cy.get(pageSelectors.widgetsDateLabel.deniedClaimByTop5PayerDateLabel)
      .should('be.visible')
      .and('have.text', desc)
    cy.get(pageSelectors.widgetsDateLabel.top5DenialCodesByTotalAmountDateLabel)
      .should('be.visible')
      .and('have.text', desc)
    cy.get(pageSelectors.widgetsDateLabel.top5DenialCodesByPayerDateLabel)
      .should('be.visible')
      .and('have.text', desc)
    cy.get(pageSelectors.widgetsDateLabel.potenialRevenueDateLabel)
      .should('be.visible')
      .and('have.text', desc)
    cy.get(pageSelectors.widgetsDateLabel.revenueRecollectionRateDateLabel)
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
    cy.get(pageSelectors.widgetsDateLabel.accountReceivableDateLabel)
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
    cy.get(pageSelectors.widgetsDateLabel.writeOffRatioDateLabel)
      .scrollIntoView()
      .should('be.visible')
      .and('have.text', desc)
  }
}

export default DashboardPage
