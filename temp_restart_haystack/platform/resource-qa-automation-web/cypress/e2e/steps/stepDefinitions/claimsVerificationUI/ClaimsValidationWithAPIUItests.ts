import { Before, After, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import ClaimsPage from 'cypress/e2e/pages/claimspage'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const claimsPage = new ClaimsPage()
const dashboardPage = new DashboardPage()
const EHR_CONNECTION = 'static - do not delete'
const CLAIM_ID = '2473140'

Before({ tags: '@claimsautomationwithapi' }, () => {
  cy.session('microsoft-login-session', () => {
    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
  })
  dashboardPage.visit()
  dashboardPage.verifyPageLoaded()
  claimsPage.clickOnClaimFlowLink()
  claimsPage.applyEhrConnectionFilterWithName(EHR_CONNECTION)
  claimsPage.clickOnClaimIdAndStoreResponse(CLAIM_ID)
})

Then('verify that billed amount should be matched with the api billed amount', () => {
  claimsPage.verifyBilledAmountWithAPI(CLAIM_ID)
})

Then('verify that allowed amount should be matched with the api allowed amount', () => {
  claimsPage.verifyAllowedAmountWithAPI(CLAIM_ID)
})

Then('verify that patient Id should be matched with the api patient Id', () => {
  claimsPage.verifyPatientIdWithAPI(CLAIM_ID)
})

Then('verify that Confidence Score should be matched with api data', () => {
  claimsPage.verifyConfidenceScore(CLAIM_ID)
})

Then('verify that copy and download button should be displayed', () => {
  claimsPage.verifyCopyRecommendationButton()
  claimsPage.verifyDownloadRecommendationButton()
})

Then('verify that A concise summary of the issue should be matched with the api data', () => {
  claimsPage.verifyRecommendationSummary(CLAIM_ID)
})

Then('verify that Any relevant codes or references should be matched with the api data', () => {
  claimsPage.verifyCarcsCode(CLAIM_ID)
  claimsPage.verifyRarcCode(CLAIM_ID)
})

Then('verify that claim id should be matched with the api data', () => {
  claimsPage.verifyClaimIdWithAPI(CLAIM_ID)
})

Then('verify that service date should be matched with api data', () => {
  claimsPage.verifyServiceDate(CLAIM_ID)
})
