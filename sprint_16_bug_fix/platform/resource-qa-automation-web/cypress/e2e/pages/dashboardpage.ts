import { contains } from 'cypress/types/jquery';
import getEnvConfig from '../../config';
const config = getEnvConfig(Cypress.env('env') || 'test');

class DashboardPage {
  private url: string;
  private dashboardLink: string;
  private configLink: string;
  private EHRConnectionLink: string;
  private overviewTab: string;
  private overviewCard: string;
  private welcomeTile: string;
  private savingsTile: string;
  private dateSelectorDropdown: string;
  private grettingText: string;
  private lastYearSavingText: string;
  private performanceTab: string;
  private kabobMenu: string;
  private menuItem = (label: string) =>
    `div[data-testid="dashboard-universal-menu"] div:contains("${label}")`;
  private toastMessageLabel: string;
  private dateFilter: string;
  private pdfReportTitle: string;
  private dateRangFilterText: string;
  private datRangePdfText: string;
  private actualDateText: string;
  private generatedByEmaiText: string;
  private creartedDateInPdf: string;
  private orgnizationLabelInPdf: string;
  private companyUrlInPdf: string;
  private tableOfContentInPdf: string;
  private coverLogo: string;
  private poweredByLogo: string;
  private coverFooter: string;
  private coverHeader: string;
  private tableOfContentPage: string;
  private FooterPagination = (startPageNumber: string, endPageNumber) =>
    `div.print-footer span:nth-child(2):contains("Page ${startPageNumber} of ${endPageNumber}")`;
  private tocHeader: string;
  private tocFooter: string;
  private revenueRecoveryTile: string;
  private revenuRecollectionRateTitle: string;
  private shortDesc: string;
  private totalRevenueCollectedLabel: string;
  private dateInterval: string;
  private revenueRecollectionXAxis: string;
  private recollectionRateYAxis: string;
  private potenialRevenueTile: string;
  private potenialRevenueTileLastMonth: string;
  private potenialRevenueTileLastYear: string;
  private savingInLastYear: string;
  private goToClaimButton: string;
  private overviewSvgImages: string;
  private perfromanceSvgImages: string;
  private shimmerLoading: string;
  private errorMessage: string;
  private tableOfContentLink: (link: string) => string;
  private pageTitle: (title: string) => string;

  constructor() {
    this.url = Cypress.env('baseUrl');
    this.dashboardLink = 'a[href="/dashboard"]';
    this.configLink = 'a[href="/config"]';
    this.EHRConnectionLink = 'a[href="/ehr-connection"]';
    this.overviewTab = 'div[data-testid="overview_area"] div h2';
    this.overviewCard = 'div[data-testid="overview_area"] div.ailevate-card-content.p-4.pt-0';
    this.welcomeTile = 'div.flex.flex-col.gap-2.flex-1.justify-between > div.flex.flex-col.gap-2 > div:nth-child(2)';
    this.savingsTile = 'h2.text-black.dark\\:text-white';
    this.dateSelectorDropdown = 'button[aria-label="Date Range"]';
    this.grettingText = 'div h1';
    this.lastYearSavingText = 'div.sm\\:pl-6 p';
    this.performanceTab = 'h2.flex-1.text-black.dark\\:text-white.text-\\[1.25rem\\]';
    this.kabobMenu = 'div[data-testid="dashboard-tools"] button[aria-label="Menu"] ';
    this.toastMessageLabel = 'div[data-testid="toast-title"]';
    this.dateFilter = 'div[data-selection-mode="single"]';
    this.pdfReportTitle = 'div#cover h2';
    this.dateRangFilterText = 'button[aria-label="Date Range"]';
    this.datRangePdfText = 'div.flex-col.gap-2 p.font-semibold';
    this.generatedByEmaiText = 'div:nth-child(1) > p.text-sm';
    this.creartedDateInPdf = 'div:nth-child(2) > p.text-sm';
    this.orgnizationLabelInPdf = 'div:nth-child(3) > h3';
    this.companyUrlInPdf = 'div.mt-2 a';
    this.tableOfContentInPdf = '#toc h2';
    this.coverLogo = 'div#cover div.justify-end svg[data-testid="platformlogo-with-icon"]';
    this.poweredByLogo = 'svg[aria-label="Powered by Ailevate"]';
    this.coverFooter = '#cover div.print-footer';
    this.coverHeader = '#cover div.print-header';
    this.tableOfContentPage = `#cover + .print\\:break-after-all + #toc`;
    this.tocHeader = '#toc div.print-header';
    this.tocFooter = '#toc div.print-footer';
    this.revenueRecoveryTile = '#welcome h2';
    this.revenuRecollectionRateTitle = '#revenue_recollection_rate h3';
    this.shortDesc = '#revenue_recollection_rate div.text-lg';
    this.totalRevenueCollectedLabel = '#revenue_recollection_rate div[data-testid="dashboard-kpi-widget-main-factoid"]';
    this.dateInterval = '#revenue_recollection_rate g.recharts-xAxis text[orientation="bottom"] tspan';
    this.revenueRecollectionXAxis = '#revenue_recollection_rate g.xAxis text.recharts-text.recharts-label tspan';
    this.recollectionRateYAxis = 'div:contains("Recollection Rate")';
    this.potenialRevenueTile = 'div[data-testid="dashboard-overview-route--welcome-card"] h3';
    this.potenialRevenueTileLastMonth = 'div.sm\\:pr-6';
    this.potenialRevenueTileLastYear = 'div.sm\\:pl-6';
    this.savingInLastYear = 'div[data-testid="dashboard-overview-route--welcome-card"] p:contains("in the last year")';
    this.goToClaimButton = 'div[data-testid="dashboard-overview-route--welcome-card"] a';
    this.overviewSvgImages = 'div[data-testid="overview_area"] svg';
    this.perfromanceSvgImages = 'div[data-testid="performance_area"] svg';
    this.shimmerLoading = '.ailds-loader';
    this.errorMessage = 'span[data-testid="error-card-message"]';
    this.tableOfContentLink = (link: string) => `a[href="${link}"]`;
    this.pageTitle = (title: string) => `h3[data-testid="dashboard-widget-card--title"]:contains("${title}")`;
  }

  visit() {
    cy.visit(this.url);
  }

  clickDashboardLink() {
    cy.get(this.dashboardLink).click();
  }

  verifyPageLoaded() {
    cy.url().should('include', '/dashboard');
  }

  verifyOverviewTabVisible(tabName: string) {
    cy.get(this.overviewTab).should('be.visible').and('have.text', tabName);
  }

  verifyRecommendedActionsTabUrl() {
    cy.url().should('include', '/dashboard/recommended-actions');
  }

  verifyOverviewCardVisible() {
    cy.get(this.overviewCard).should('be.visible');
  }

  verifyWelcomeTileVisible() {
    cy.get(this.welcomeTile).should('be.visible');
  }

  verifySavingsTileVisible() {
    cy.get(this.savingsTile).should('be.visible');
  }

  applyDateFilter(dateRange: string) {
    cy.get(this.dateSelectorDropdown).click();
    cy.get(this.dateFilter)
      .filter((_, el) => el.textContent.includes(dateRange))
      .click();
  }

  verifySavingsInLastYearVisible() {
    cy.get(this.savingInLastYear).should('be.visible');
  }

  veifyGoToClaimButton() {
    cy.get(this.goToClaimButton).should('be.visible');
  }

  verifyGrettingTextVisible(grettingMessage: string) {
    cy.get(this.grettingText).should('be.visible').and('have.text', grettingMessage);
  }

  verifyPotenialRevenueDetectedTextVisible(tileMessage: string) {
    cy.get(this.potenialRevenueTile).should('be.visible').and('have.text', tileMessage);
  }

  verifyPotenialRevenueDetectMatrics() {
    cy.get(this.potenialRevenueTileLastMonth).should('be.visible');
    cy.get(this.potenialRevenueTileLastYear).should('be.visible');
  }

  verifyLastYearSavingTextVisible(lastYearText: string) {
    cy.get(this.lastYearSavingText).should('have.text', lastYearText);
  }

  verifyOverviewMetricVisible() {
    cy.get(this.overviewSvgImages).first().scrollIntoView().should('be.visible');;
  }

  verifyPerformanceMetricVisible() {
    cy.get(this.perfromanceSvgImages).first().scrollIntoView().should('be.visible');
  }

  throttleNetwork() {
    cy.intercept('**/api/**', (req) => {
      req.on('response', (res) => {
        res.setDelay(2000);
      });
    });
  }

  shimmerLoadingPlaceholder() {
    cy.get(this.shimmerLoading).should('exist');
  }

  scrollToBottom() {
    cy.scrollTo('bottom');
  }

  dataFailedToLoadInOverview() {
    cy.intercept('**/api/kpi/potential_revenue**', {
      statusCode: 500,
      body: {},
    }).as('failedOverviewLoad');
  }

  verifyErrorMessage() {
    cy.get(this.errorMessage).scrollIntoView().should('exist');
  }

  verifyPerformanceTabVisible() {
    cy.get(this.performanceTab).contains('Performance').should('be.visible');
  }

  clickConfigLink() {
    cy.get(this.configLink).click();
  }

  verifyConfigLinkVisible() {
    cy.get(this.configLink).should('be.visible');
  }

  clickEHRConnectionLink() {
    cy.get(this.EHRConnectionLink).click();
  }

  verifyEHRConnectionLinkVisible() {
    cy.get(this.EHRConnectionLink).should('be.visible');
  }

  verifyEHRConnectionPage() {
    cy.url().should('include', '/ehr-connection');
  }

  verifyDashboardLinkVisible() {
    cy.get(this.dashboardLink).should('be.visible');
  }

  clickOnKabobMenu() {
    cy.get(this.kabobMenu).click();
  }

  clickOnPdfOption(menuName: string) {
    cy.intercept('POST', '**/api/export/pdf**').as('getItems');
    cy.get(this.menuItem(menuName)).click();
    cy.wait('@getItems')
      .its('response.statusCode')
      .should('eq', 200);
  }

  verifyToastMessage(successMessage: string) {
    cy.get(this.toastMessageLabel)
      .should('be.visible')
      .and('contain.text', successMessage);
  }

  visitPage() {
    cy.visit("https://app.test-env.eng.ailevate.com/dashboard?print=true");
  }

  verifyPdfReportTitle(title: string) {
    cy.get(this.pdfReportTitle)
      .should('be.visible')
      .and('have.text', title);
  }

  getTextFromDashboard(): Cypress.Chainable<string> {
    return cy.get(this.dateRangFilterText)
      .should('be.visible')
      .invoke('text')
      .then((text) => {
        this.actualDateText = text.trim();
        console.log('Actual value is: ' + this.actualDateText);
        return this.actualDateText;
      });
  }

  getDateRangeTextFromPdf(): Cypress.Chainable<string> {
    return cy.get(this.datRangePdfText) // Use correct selector
      .should('be.visible')
      .invoke('text')
      .then((text) => {
        const trimmedText = text.trim();
        const [dateRange] = trimmedText.split(',');

        return dateRange;
      });
  }

  validateTitleInPdf() {
    cy.log(`Actual Date Text: ${this.actualDateText}`);

    let expectedDateText: string;

    this.getDateRangeTextFromPdf().then((text) => {
      expectedDateText = text;
      cy.wrap(this.actualDateText).should('include', expectedDateText);
    });
  }

  verifyGeneratedByEmailText(email: string) {
    cy.get(this.generatedByEmaiText)
      .should('be.visible')
      .and('contain.text', email);
  }

  verifyGeneratedDateInPdf(date: Date = new Date()) {
    const formatter = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

    const formattedDate = formatter.format(date);

    cy.get(this.creartedDateInPdf).should('have.text', formattedDate);
  }

  verifyOrganizationsLabel() {
    cy.get(this.orgnizationLabelInPdf).should('be.visible');
  }

  verifyCompanyUrl(url: string) {
    cy.get(this.companyUrlInPdf)
      .should('be.visible')
      .and('have.text', url);
  }

  verifyTableOfContentText(title: string) {
    cy.get(this.tableOfContentInPdf)
      .should('be.visible')
      .and('have.text', title);
  }

  verifyCoverPageAtTop() {
    cy.get(this.pdfReportTitle).should('be.visible');
    cy.get(this.coverLogo).should('be.visible');
  }

  verifyPoweredByLogo() {
    cy.get(this.poweredByLogo).should('be.visible');
  }

  verifyCoverFooterIsNotVisible() {
    cy.get(this.coverFooter).should('not.exist');
  }

  verifyCoverHeaderIsNotVisible() {
    cy.get(this.coverHeader).should('not.exist');
  }

  verifyTableOfContentPageAfterCoverPaage() {
    cy.get(this.tableOfContentPage).should('be.visible');
  }

  verifyPageIndexForFooter(startpageNumber: string, endPageNumber: string) {
    cy.get(this.FooterPagination(startpageNumber, endPageNumber)).should('be.visible');
  }

  verifyTocHeaderIsNotVisible() {
    cy.get(this.tocHeader).should('not.exist');
  }

  verifyTocFooterIsVisible() {
    cy.get(this.tocFooter).should('be.visible');
  }

  verifyRevenueRecoveryTile(title: string) {
    cy.get(this.revenueRecoveryTile).should('be.visible')
      .and('have.text', title);
  }

  verifyRecollectionRateTitle(title: string) {
    cy.get(this.revenuRecollectionRateTitle).should('be.visible')
      .and('have.text', title);

  }

  verifyShortDesc(title: string) {
    cy.get(this.shortDesc).should('be.visible')
      .and('have.text', title);
  }

  verifyTotalRevenueCollectedLabel() {
    cy.get(this.totalRevenueCollectedLabel).should('be.visible');
  }

  verifyDateInterval() {
    const expectedGapDays = 3;

    cy.get(this.dateInterval).then($els => {
      const labels = [...$els]
        .map(el => (el.textContent || '').trim())
        .filter(Boolean);

      expect(labels.length, 'at least two date labels').to.be.greaterThan(1);

      const toDates = (dates: string[]): Date[] => {
        let currentYear: number | null = null;
        let prevMonth = -1;

        return dates.map(dateStr => {
          const [m, d] = dateStr.split('/').map(Number);

          if (currentYear === null) {
            currentYear = new Date().getFullYear();
          }

          if (prevMonth !== -1 && m < prevMonth) {
            currentYear += 1;
          }

          prevMonth = m;
          return new Date(Date.UTC(currentYear, m - 1, d));
        });
      };

      const dateObjects = toDates(labels);

      for (let i = 1; i < dateObjects.length; i++) {
        const gap =
          (dateObjects[i].getTime() - dateObjects[i - 1].getTime()) /
          (1000 * 60 * 60 * 24);

        expect(Math.round(gap), `${labels[i - 1]} -> ${labels[i]} gap`).to.equal(expectedGapDays);
      }
    });
  }

  verifyRevenuRecollectionChartXAxisLabel(axisText: string) {
    cy.get(this.revenueRecollectionXAxis).should('be.visible')
      .and('have.text', axisText);
  }

  verifyYAxisLabel() {
    cy.get(this.recollectionRateYAxis).should('be.visible');
  }

  verifyTableOfContentLinkClickable(link: string) {
    cy.get(this.tableOfContentLink(link)).should('be.visible');
  }

  clickOnLinkFromTableOfContentPage(link: string) {
    cy.get(this.tableOfContentLink(link)).should('be.visible').click();
  }

  validatePageTitleInPdf(title: string) {
    cy.get(this.pageTitle(title)).should('be.visible');
  }
}

export default DashboardPage;
