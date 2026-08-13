import { Before, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import EmailDigestPage from '../../../pages/emaildigestpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const dashboardPage = new DashboardPage()
const emailDigestPage = new EmailDigestPage()

Before({ tags: '@athenaemaildigestautomation' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
    dashboardPage.verifyPageLoaded()
  })
})

When('user create athena digest Scheduler from api', () => {
  const ehrType = 'athena'
  emailDigestPage.createEmailDigestFromAPI(ehrType)
})

When('verify that Error state should be displayed', () => {
  emailDigestPage.verifyErrorState()
})
