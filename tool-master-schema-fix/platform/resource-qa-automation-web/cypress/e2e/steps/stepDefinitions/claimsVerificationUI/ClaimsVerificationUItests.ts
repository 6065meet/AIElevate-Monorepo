import { Before, DataTable, Given, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import ClaimsPage from '../../../pages/claimspage'
import DashboardPage from '../../../pages/dashboardpage'
import EhrConnectionPage from '../../../pages/ehrconnectionautomationpage'
import LoginPage from '../../../pages/loginpage'
import ContractsPage from '../../../pages/contractspage'

const loginPage = new LoginPage()
const claimsPage = new ClaimsPage()
const ehrConnectionPage = new EhrConnectionPage()
const dashboardPage = new DashboardPage()
const contractsPage = new ContractsPage()

Before({ tags: '@claimsautomation' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
    dashboardPage.verifyPageLoaded()
  })
})

When('I click on claims link', () => {
  claimsPage.clickOnClaimFlowLink()
})

Given('user add the ehr conenction from api and add the claim into that ehr connection', () => {
  ehrConnectionPage.createEHRAndUpdateClaims()
  claimsPage.createClaimUsingAPI()
})

When('I apply filter for the ehr connection which is created from api', () => {
  claimsPage.applyEhrConnectionFilter()
})

Then('I should see the {string} page header', (pageTitle: string) => {
  claimsPage.verifyClaimsPage(pageTitle)
})

When('I apply filter for the ehr connection', () => {
  claimsPage.applyEhrConnectionFilter()
})

When('I click on claim {string}', (claimId: string) => {
  claimsPage.clickOnClaimId(claimId)
})

When('I click on X icon to close the toaster', () => {
  claimsPage.clickXIconToCloseToaster()
})

When('I click on {string} after applying claim filter', (claim: string) => {
  claimsPage.searchClaim(claim)
  claimsPage.clickClaim()
})

When('I search with claim id {string}', (claim: string) => {
  claimsPage.searchClaim(claim)
})

Then('verify that {string} should be displayed in list', (claim: string) => {
  claimsPage.verifyClaimInList(claim)
})

When('I apply the claim id {string} filter', (claim: string) => {
  claimsPage.applyClaimFilter(claim)
})

When('I apply the appeal {string} status filter', (status: string) => {
  claimsPage.applyAppealFilter(status)
})

Then('verify that {string} appeal status should be displayed into the list', (status: string) => {
  claimsPage.verifyAppealStatusInList(status)
})

When('I apply the potential revenue {string} filter', (revenue: string) => {
  claimsPage.applyRevenueFilter(revenue)
})

Then('verify that {string} revenue should be displayed into the list', (revenue: string) => {
  claimsPage.verifyPotentialRevenueInList(revenue)
})

Then(
  'verify that below columns should be displayed into the claims tab',
  (dataTable: DataTable) => {
    const expectedColumns = dataTable.raw().flat()
    contractsPage.verifyColumnsInRightSideGrid(expectedColumns)
  }
)

When('user open the filter dropdown', () => {
  claimsPage.openFilterPopup()
})

Then('verify that clear all filter button should be displayed and disabled', () => {
  claimsPage.verifyClearAllFilterButton()
})

When('user click on Encounters link', () => {
  claimsPage.clickEncounterLink()
})

When('user click on services tab', () => {
  claimsPage.clickServicesLink()
})

Then('verify that {string} section should be displayed', (title: string) => {
  claimsPage.verifyRecommendedSection(title)
})

Then('verify that confidence score should be displayed', () => {
  claimsPage.verifyConfidenceScore()
})

Then('verify that services confidence score should be displayed', () => {
  claimsPage.verifyServiceConfidenceScore()
})

When('I apply the claim id {string} filter in services tab', (claim: string) => {
  claimsPage.applyClaimIdFilterInServices(claim)
})

When('I click on service id to view service page', () => {
  claimsPage.clickServiceId()
})

When('user enter {string} in search textbox of claim', (procedureCode: string) => {
  claimsPage.enterSearch(procedureCode)
})

Then('verify that {string} procedure code should be displayed into the list', (code: string) => {
  claimsPage.verifyProcedureCodeInList(code)
})

Then('verify that {string} description should be displayed into the list', (desc: string) => {
  claimsPage.verifyDescInList(desc)
})

Then('verify that {string} denial code should be displayed into the list', (code: string) => {
  claimsPage.verifyDenialCodeInList(code)
})

Then(
  'verify that {string} error message should be displayed in service list',
  (message: string) => {
    claimsPage.verifyErrorMessage(message)
  }
)

Then('verify that services search textbox should be empty', () => {
  claimsPage.verifyEmptySearch()
})

When('I click on service start date calendar icon', () => {
  claimsPage.clickServiceStartCalendarIcon()
})

When('I click on last updated date calendar icon', () => {
  claimsPage.clickServiceLastUpdatedCalendarIcon()
})

Then('verify that {string} text should be displayed beside the filter button', (text: string) => {
  claimsPage.verifyCount(text)
})

When('user click on clear all filter button', () => {
  claimsPage.clickClearAllButton()
})

Then('verify that count should be greater than 1', () => {
  claimsPage.verifyCountGreaterThan1()
})

Then(
  'verify that {string} encounter id should be displayed into the list',
  (encounterId: string) => {
    claimsPage.verifyEncounterIdInList(encounterId)
  }
)
