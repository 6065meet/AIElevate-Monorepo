import { Before, Given, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@dashboard' }, () => {
  cy.session('microsoft-login-session', () => {
    // ensure no cached sessions are restored
    cy.then(Cypress.session.clearAllSavedSessions)
    cy.then(Cypress.session.clearCurrentSessionData)

    // optional extra hard reset
    cy.clearCookies()
    cy.clearLocalStorage()
    cy.clearAllSessionStorage()

    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
    dashboardPage.verifyPageLoaded()
  })
})

Given('I am on the Dashboard page', () => {
  dashboardPage.visit()
  dashboardPage.verifyPageLoaded()
})

When('I click on the Dashboard link', () => {
  dashboardPage.clickDashboardLink()
})

Then('the Dashboard page should load successfully', () => {
  dashboardPage.verifyPageLoaded()
})

Then('the breadcrumb should be visible', () => {
  dashboardPage.verifyBreadcrumbVisible()
})

Then('the breadcrumb should remain sticky after I scroll to bottom', () => {
  dashboardPage.verifyBreadcrumbVisibleafterscroll()
})

Then('the Overview card should be visible', () => {
  dashboardPage.verifyOverviewCardVisible()
})

Then(
  'I should see personalized greeting message {string} in the Welcome tile',
  (message: string) => {
    dashboardPage.verifyGrettingTextVisible(message)
  }
)

Then('I should see the most relevant dynamic message in the Welcome tile', () => {
  dashboardPage.verifyWelcomeTileVisible()
})

Then('I should see {string} with 2 metrics displayed', (tile: string) => {
  dashboardPage.verifyPotenialRevenueDetectedTextVisible(tile)
  dashboardPage.verifyPotenialRevenueDetectMatrics()
})

Then('the right savings metric should show the amount saved', () => {
  dashboardPage.verifySavingsInLastYearVisible()
})

Then('the static text {string} should be visible', (lastYearText: string) => {
  dashboardPage.verifyLastYearSavingTextVisible(lastYearText)
})

Then('the right metric should still show {string} should be visible', (text: string) => {
  dashboardPage.verifyLastYearSavingTextVisible(text)
})

Then('I should see Go to claim button should be visible', () => {
  dashboardPage.veifyGoToClaimButton()
})

Then('the Welcome tile should be visible', () => {
  dashboardPage.verifyWelcomeTileVisible()
})

Then('I should see placeholder SVGs Overview and Performance sections', () => {
  dashboardPage.verifyOverviewMetricVisible()
  dashboardPage.verifyPerformanceMetricVisible()
})

When('I throttle the network', () => {
  dashboardPage.throttleNetwork()
})

When('I load the Dashboard page', () => {
  dashboardPage.visit()
})

Then('I should see shimmer loading placeholders', () => {
  dashboardPage.shimmerLoadingPlaceholder()
})

When('I scroll to the bottom of the Overview page', () => {
  dashboardPage.scrollToBottom()
})

When('data fails to load in Overview widgets', () => {
  dashboardPage.dataFailedToLoadInOverview()
  dashboardPage.visit()
})

Then('I should see individual error messages per widget', () => {
  dashboardPage.verifyErrorMessage()
})

Then('the URL should include "/dashboard/recommended-actions"', () => {
  dashboardPage.verifyRecommendedActionsTabUrl()
})

Then('the Dashboard left panel button should be visible', () => {
  dashboardPage.verifyDashboardLinkVisible()
})

When('I click on the Config link in the left panel', () => {
  dashboardPage.clickConfigLink()
})

Then('the Configuration page should load successfully', () => {
  cy.url().should('include', '/config')
})

Then('the Config left panel button should be visible', () => {
  dashboardPage.verifyConfigLinkVisible()
})

When('I click on the EHR Connection link in the left panel', () => {
  dashboardPage.clickEHRConnectionLink()
})

Then('the EHR Connection page should load successfully', () => {
  dashboardPage.verifyEHRConnectionPage()
})

Then('the EHR Connection left panel button should be visible', () => {
  dashboardPage.verifyEHRConnectionLinkVisible()
})

When('I click on kabob menu', () => {
  dashboardPage.clickOnKabobMenu()
})

When('I click on {string} button', (menuItem: string) => {
  dashboardPage.clickOnPdfOption(menuItem)
})

Then('verify that {string} message should be displayed', (message: string) => {
  dashboardPage.verifyToastMessage(message)
})

When('I apply the {string} date filter', (dateFilter: string) => {
  dashboardPage.applyDateFilter(dateFilter)
  dashboardPage.getTextFromDashboard()
})

When('I visit the print pdf page', () => {
  dashboardPage.visitPage()
})

When('verify that {string} title should be displayed', (title: string) => {
  dashboardPage.verifyPdfReportTitle(title)
})

Then('verify that selected date range from the dashboard should be displayed', () => {
  dashboardPage.getDateRangeTextFromPdf()
  dashboardPage.validateTitleInPdf()
})

Then('verify that {string} should be displayed', (email: string) => {
  dashboardPage.verifyGeneratedByEmailText(email)
})

Then('verify that timestamp of when pdf was created should be displayed', () => {
  dashboardPage.verifyGeneratedDateInPdf()
})

Then('verify that orgnization label should be displayed', () => {
  dashboardPage.verifyOrganizationsLabel()
})

Then('verify that company url {string} should be displayed', (url: string) => {
  dashboardPage.verifyCompanyUrl(url)
})

Then('verify that {string} text should be displayed', (title: string) => {
  dashboardPage.verifyTableOfContentText(title)
})

Then('verify that I see Cover page and its content as first page', () => {
  dashboardPage.verifyCoverPageAtTop()
})

Then('verify that I should see the Powered by ailevate branding at the bottom-left corner', () => {
  dashboardPage.verifyPoweredByLogo()
})

Then('verify that footer should not be visible', () => {
  dashboardPage.verifyCoverFooterIsNotVisible()
})

Then('verify that header should not be visible', () => {
  dashboardPage.verifyCoverHeaderIsNotVisible()
})

Then('verify that table of content page is followed by cover page', () => {
  dashboardPage.verifyTableOfContentPageAfterCoverPaage()
})

Then(
  'verify that page {string} of {string} should be displayed in footer',
  (startpageNumber: string, endPageNumber: string) => {
    dashboardPage.verifyPageIndexForFooter(startpageNumber, endPageNumber)
  }
)

Then('verify that table of content page does not have header', () => {
  dashboardPage.verifyTocHeaderIsNotVisible()
})

Then('verify that table of content page should have footer', () => {
  dashboardPage.verifyTocFooterIsVisible()
})

Then('verify that {string} title should be displayed in pdf', (title: string) => {
  dashboardPage.verifyRevenueRecoveryTile(title)
})

Then('verify that I should see {string} header section', (title: string) => {
  dashboardPage.verifyRecollectionRateTitle(title)
})

Then(
  'verify that short description {string} should be displayed below the Revenue Recollection Rate header',
  (title: string) => {
    dashboardPage.verifyShortDesc(title)
  }
)

Then('verify that main metric card has Total Revenue Collected section', () => {
  dashboardPage.verifyTotalRevenueCollectedLabel()
})

Then('verify that fixed number of buckets in axis should be displayed', () => {
  dashboardPage.verifyRevenueRecoveryDateInterval()
})

Then('verify that {string} label should be displayed on X-Axis', (axisText: string) => {
  dashboardPage.verifyRevenuRecollectionChartXAxisLabel(axisText)
})

Then('verify that Recollection Rate label should be displayed on Y axis', () => {
  dashboardPage.verifyYAxisLabel()
})

Then('verify that {string} link text should be displayed', (linkText: string) => {
  dashboardPage.verifyTableOfContentLinkClickable(linkText)
})

When('I click on {string} link', (linkName: string) => {
  dashboardPage.clickOnLinkFromTableOfContentPage(linkName)
})

Then('verify that {string} should be opened', (title: string) => {
  dashboardPage.validatePageTitleInPdf(title)
})

Then('I should see {string} header section for potenial revenue', (title: string) => {
  dashboardPage.verifyPotenialRevenueTitleTextInPdf(title)
})

Then(
  'I should see the {string} short desc under the potenial revenue section',
  (shortDesc: string) => {
    dashboardPage.verifyShortDescPotenialRevenueTitleInPdf(shortDesc)
  }
)

Then('on right side of the main metric I should see {string}  KPI metric', (message: string) => {
  dashboardPage.verifyRevenueRecoveryMatricTextInPdf(message)
})

Then('verify that {string} header title should be displayed', (title: string) => {
  dashboardPage.verifyAccountReceivableHeader(title)
})

Then('verify that {string} short desc should be displayed', (shortDesc: string) => {
  dashboardPage.verifyAccountReceivableShortDesc(shortDesc)
})

Then(
  'verify that fixed number of buckets in axis should be displayed for Accounts Receivable chart',
  () => {
    dashboardPage.verifyAccountReceivableDateInterval()
  }
)

When('I get the main metric value from dashboard for Accounts Receivable chart', () => {
  dashboardPage.getAccountReceivableMainMatricLDashboard()
})

Then(
  'verify that I should see Main Metric Card that displays metric as displayed in Dashboard for Accounts Receivable chart',
  () => {
    dashboardPage.VerifyMainMatricValueWithDashboard()
  }
)

Then('on right side of the main metric I should see {string} KPI metric', (label: string) => {
  dashboardPage.verifyAgingBucketLabel(label)
})

Then('I should see division of Aging Buckets in {string}', (value: string) => {
  dashboardPage.verifyAgingBucketValue(value)
})

Then('verify that I should see {string} header in write off ratio section', (header: string) => {
  dashboardPage.verifyWriteOddRatioHeader(header)
})

Then(
  'verify that short description {string} should be displayed below the write off ratio header',
  (shortDesc: string) => {
    dashboardPage.verifyWriteOddRatioShortDesc(shortDesc)
  }
)

Then(
  'verify that fixed number of buckets in axis should be displayed for write-off ratio chart',
  () => {
    dashboardPage.verifyWriteOffRatioDateInterval()
  }
)

When('I get the main metric value from dashboard for write off ratio chart', () => {
  dashboardPage.getWriteOffRatioMainMatricDashboard()
})

Then(
  'verify that I should see Main Metric Card that displays metric as displayed in Dashboard for write off ratio chart',
  () => {
    dashboardPage.VerifyWriteOffMainMatricValueWithDashboard()
  }
)

Then('verify that I should see the {string} to be applied', (dateRange: string) => {
  dashboardPage.verifyDateFilterApplied(dateRange)
})

Then('verify that I should see the {string} option', (dateRange: string) => {
  dashboardPage.verifyDateFilterOptions(dateRange)
})

Then("verify that user should see dates in the options are dynamic as per today's date", () => {
  dashboardPage.assertDateFilterOptionsCompact()
})

When("I select the today's date from date picker", () => {
  dashboardPage.selectTodayFromDatePicker()
})

Then("verify that user should see today's date populated", () => {
  dashboardPage.verifyTodayFilterApplied()
})

Then('verify that {string} should be displayed in all widgets', (label: string) => {
  dashboardPage.verifyWidgetsDateLabel(label)
})
