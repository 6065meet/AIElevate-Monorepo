import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import ClaimsPage from '../../../pages/claimspage'
import DashboardPage from '../../../pages/dashboardpage'
import EhrConnectionPage from '../../../pages/ehrconnectionautomationpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const claimsPage = new ClaimsPage()
const dashboardPage = new DashboardPage()
const ehrConnectionPage = new EhrConnectionPage()

Before({ tags: '@claimsfetchautomation' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
    dashboardPage.verifyPageLoaded()
  })
})

Then('verify that claims related to that ehr connection should be displayed', () => {
  claimsPage.verifyTotalClaimsCount()
})

Then('user deleted the created organization from api', () => {
  ehrConnectionPage.deleteEhrFromAPI()
})

When('I trigger the api to fetch the claims', () => {
  claimsPage.triggerApiToFetchClaims()
})

When('I clean up the claim pulling queue to fetch the new claims', () => {
  claimsPage.cleanupDeniedClaimsQueue()
})

When('I open the recently fetched claim', () => {
  claimsPage.clickOnFirstClaimId()
})

Then('verify that claim not found page should be displayed', () => {
  claimsPage.verifyNoClaimPage()
})
