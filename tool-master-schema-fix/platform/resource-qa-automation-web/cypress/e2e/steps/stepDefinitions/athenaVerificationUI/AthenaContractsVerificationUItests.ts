import { Before } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@athenacontracts' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
    dashboardPage.verifyPageLoaded()
  })
})
