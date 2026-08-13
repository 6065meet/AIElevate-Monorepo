import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import ClaimsPage from '../../../pages/claimspage'
import DashboardPage from '../../../pages/dashboardpage'
import EhrConnectionPage from '../../../pages/ehrconnectionautomationpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const claimsPage = new ClaimsPage()
const dashboardPage = new DashboardPage()
const ehrConnectionPage = new EhrConnectionPage()

Before({ tags: '@athenaclaimsfetchautomation' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
    dashboardPage.verifyPageLoaded()
  })
})

When('I enter the base url', () => {
  ehrConnectionPage.enterBaseUrl()
})

When('I enter client id', () => {
  ehrConnectionPage.enterClientId()
})

When('I enter client secret', () => {
  ehrConnectionPage.enterClientSecret()
})
