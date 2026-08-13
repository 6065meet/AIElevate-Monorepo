import { Before, Given, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import ClaimsPage from 'cypress/e2e/pages/claimspage'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import EhrConnectionPage from 'cypress/e2e/pages/ehrconnectionautomationpage'

const loginPage = new LoginPage()
const claimsPage = new ClaimsPage()
const ehrConnectionPage = new EhrConnectionPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@claimsautomation' }, () => {
  cy.session('microsoft-login-session', () => {
    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
    dashboardPage.verifyPageLoaded()
  })
})

Given('I click on claims link', () => {
  claimsPage.clickOnClaimFlowLink()
})

Given('user add the ehr conenction from api and add the claim into that ehr connection', () => {
  ehrConnectionPage.createEHRAndUpdateClaims()
  claimsPage.createClaimUsingAPI()
})

When('I apply filter for the ehr connection which is created from api', () => {
  ehrConnectionPage.applyEhrConnectionFilter()
})

Then('I should see the {string} page header', (pageTitle: string) => {
  claimsPage.verifyClaimsPage(pageTitle)
})

When('I apply filter for the ehr connection', () => {
  claimsPage.applyEhrConnectionFilter()
})

When('I apply filter for the ehr connection {string}', (connectioName: string) => {
  claimsPage.applyEhrConnectionFilterWithName(connectioName)
})

When('I click on {string} after applying claim filter', (claimId: string) => {
  claimsPage.applyClaimFilter(claimId)
  claimsPage.clickOnClaimId(claimId)
})

Then('verify that {string} should be displayed in claim interface', (claimId: string) => {
  claimsPage.verifyClaimIdInsideInterface(claimId)
})

Then(
  'verify that patient ID {string} should be displayed in claim interface',
  (patientId: string) => {
    claimsPage.verifyPatientIdInsideInterface(patientId)
  }
)

Then(
  'each claim entry should display the total cost {string} of the treatment associated with that claim',
  (totalAmount: string) => {
    claimsPage.verifyTotalBilledAmountInsideInterface(totalAmount)
  }
)

When('I enter the {string} in search textbox', (searchText: string) => {
  claimsPage.enterSearchText(searchText)
})

Then('verify that encounter id {string} should be displayed in list', (encounterId: string) => {
  claimsPage.verifyEncounterId(encounterId)
})

Then('verify that claim id {string} should be displayed in list', (claimId: string) => {
  claimsPage.verifyClaimId(claimId)
})

Then('verify that patient id {string} should be displayed in list', (patientId: string) => {
  claimsPage.verifyPatientId(patientId)
})

Then('verify that patient name {string} should be displayed in list', (patientName: string) => {
  claimsPage.verifyPatientName(patientName.replace('*', ''))
})

Then('verify that payer {string} should be displayed in list', (payer: string) => {
  claimsPage.verifyPayer(payer.replace('*', ''))
})

Then('verify that ehr status should be displayed in list', () => {
  claimsPage.verifyEhrStatus()
})

Then('verify that search textbox should be displayed', () => {
  claimsPage.verifySearchTextbox()
})

Then(
  'verify that {string} search placeholder text should be displayed',
  (searchPlaceholder: string) => {
    claimsPage.verifySearchPlaceholder(searchPlaceholder)
  }
)

Then('verify that magnifying glass icon should be displayed', () => {
  claimsPage.verifyMagnifyingGlassIcon()
})

Then('verify that X icon should be displayed', () => {
  claimsPage.verifyXIconInSearchTextbox()
})

When('I click on X icon', () => {
  claimsPage.clickOnXIcon()
})

Then('verify that claims search textbox should be empty', () => {
  claimsPage.verifyEmptySearchTextbox()
})

Then(
  'verify that {string} error message should be displayed while no claims are present',
  (message: string) => {
    claimsPage.verifyNoClaimsMessage(message)
  }
)

When('I click claim id sort indicator once', () => {
  claimsPage.clickOnClaimIdSortIndicator()
})

Then('verify that Sort order should be ascending for that column', () => {
  claimsPage.verifySortClaimId('asc')
})

When('I click claim id sort indicator twice', () => {
  claimsPage.clickOnClaimIdSortIndicator()
  cy.wait(500) // wait for sort animation
  claimsPage.clickOnClaimIdSortIndicator()
})

Then('verify that Sort order should be descending for that column', () => {
  claimsPage.verifySortClaimId('desc')
})

Then('verify that sort order should reset for that column', () => {
  claimsPage.verifySortingReset()
})

When('I refresh the claims page', () => {
  claimsPage.refershPage()
})

Then('verify that sort does not reset', () => {
  claimsPage.verifyUrlAfterSorting()
})

Then('verify that default sorting order is last updated', () => {
  claimsPage.verifyDefaultSorting()
})

Then('verify that each eligible claim should display the Potential Revenue value column', () => {
  claimsPage.verifyPotentialRevenue()
})

When('I click on claim {string}', (claimId: string) => {
  claimsPage.clickOnClaimId(claimId)
})

When('I click on X icon to close the claim detail page', () => {
  claimsPage.clickOnCloseIconToCloseClaimView()
})

Then(
  'verify that I should return to the same scroll position and claim {string} should be displayed',
  (claimId: string) => {
    claimsPage.verifyScrollPoisition(claimId)
  }
)

Then('I click on {string} and store the response', (claimId: string) => {
  claimsPage.clickOnClaimIdAndStoreResponse(claimId)
})

When('I click on Services', () => {
  claimsPage.clickOnServices()
})

When('I click on Recommendation', () => {
  claimsPage.clickOnRecommendation()
})

When('I click on AI Agent Log', () => {
  claimsPage.clickOnAIAgentLog()
})

When('I click on Files', () => {
  claimsPage.clickOnFiles()
})

Then('verify that I see the {string} denial code for the claim', (code: string) => {
  claimsPage.verifyDenialCode(code)
})

Then('verify that I see the Last Updated for the claim', () => {
  claimsPage.verifyLastUpdatedDate()
})

Then('verify that denial services section should be displayed', () => {
  claimsPage.verifyDenialOptionInService()
})

Then('verify that recommendation description should be displayed', () => {
  claimsPage.verifyRecommendationDesc()
})

Then('verify that {string} message should be displayed for AI agent logs', (message: string) => {
  claimsPage.verifyAgentLogMessage(message)
})

Then('verify that download button should be displayed', () => {
  claimsPage.verifyDownloadFileButton()
})

When('I click on EDI file download button', () => {
  claimsPage.clickOnEdiFileDownloadfButton()
})

Then('verify that previous and next button should be disabled', () => {
  claimsPage.verifyDisablePreviousClaimButton()
  claimsPage.verifyDisableNextClaimButton()
})

When('I select the claim {string} from claim dropdown', (claimId: string) => {
  claimsPage.applyClaimFilter(claimId)
})

Then('verify that previous and next button should be enabled', () => {
  claimsPage.verifyEnableNextClaimButton()
  claimsPage.verifyEnablePreviousClaimButton()
})

When('I click on next claim button', () => {
  claimsPage.clickNextClaimButton()
})

When('I click on previous claim button', () => {
  claimsPage.clickPreviousClaimButton()
})

Then(
  'verify that events connected in chronological order reflecting the claim processing workflow',
  () => {
    claimsPage.verifyEventTimeInChronologicalOrder()
  }
)

Then('verify that time stamp should be displayed', () => {
  claimsPage.verifyTimeStampDisplay()
})

Then('verify that denied_claims_remediation stage should be displayed', () => {
  claimsPage.verifyStageDisplay()
})

Then('verify that view event button should be displayed', () => {
  claimsPage.verifyViewEvent()
})

Then('verify that {string} status should be displayed', (status: string) => {
  claimsPage.verifyStatus(status)
})

Then('verify that event should include a timestamp, message, stage and status', () => {
  claimsPage.verifyEachEventDetails()
})

Then('verify that {string} page title should be displayed for claim', (title: string) => {
  claimsPage.verifyTitle(title)
})
