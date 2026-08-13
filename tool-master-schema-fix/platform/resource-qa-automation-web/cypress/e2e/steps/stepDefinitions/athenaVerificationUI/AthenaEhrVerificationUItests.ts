import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import EhrConnectionPage from '../../../pages/ehrconnectionautomationpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const dashboardPage = new DashboardPage()
const ehrConnectionPage = new EhrConnectionPage()

Before({ tags: '@athenaehrautomation' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
    dashboardPage.verifyPageLoaded()
  })
})

Then('verify that {string} title in step 2', (title: string) => {
  ehrConnectionPage.verifyTitleInStep2(title)
})

Then('verify that {string} description in step 2', (desc: string) => {
  ehrConnectionPage.verifyDescInStep2(desc)
})

Then(
  'verify that {string} placeholder should be displayed for the base url',
  (placeholder: string) => {
    ehrConnectionPage.verifyBaseUrlPlaceholder(placeholder)
  }
)

Then('verify that {string} error message for the base url', (message: string) => {
  ehrConnectionPage.verifyEmptyUrlMessage(message)
})

Then('verify that {string} for the client id', (message: string) => {
  ehrConnectionPage.verifyEmptyClientIdMessage(message)
})

Then('verify that {string} for the client secret', (message: string) => {
  ehrConnectionPage.verifyEmptyClientSecrectMessage(message)
})

When('I click on show secret button', () => {
  ehrConnectionPage.clickShowPasword()
})

Then('verify that secret value should be visible', () => {
  ehrConnectionPage.verifyShowPassword('Hide password')
})

Then('verify that secret should be hidden', () => {
  ehrConnectionPage.verifyShowPassword('Show password')
})

When('I create Athena EHR from API', () => {
  ehrConnectionPage.createEhrwithAPIForAthena()
})

When('I click on edit button for the api connection', () => {
  ehrConnectionPage.clickEditApiButton()
})

Then('verify that client secret is not in editable mode', () => {
  ehrConnectionPage.verifyDisableClientSecretField()
})

Then('verify that unlock icon should be displayed', () => {
  ehrConnectionPage.verifyUnlockSecretIcon()
})

When('I click on unlock icon', () => {
  ehrConnectionPage.clickUnlockIcon()
})

Then('verify that lock icon should be displayed', () => {
  ehrConnectionPage.verifyLockSecretIcon()
})

Then('verify that undo icon should be displayed', () => {
  ehrConnectionPage.verifyLockSecretIcon()
})

When('I click on undo icon', () => {
  ehrConnectionPage.clickUnlockIcon()
})

When('I click on the Test and save Connection button to save the api', () => {
  ehrConnectionPage.clickAthenaTestAndSave()
})

When('I enter the incorrect base url', () => {
  ehrConnectionPage.enterIncorrectBaseUrl()
})

Then('verify that Try Again button should be enabled', () => {
  ehrConnectionPage.verifyTryAgainEnableButton()
})

Then('verify that {string} api error message should be displayed', (message: string) => {
  ehrConnectionPage.verifyApiErrorDetailsPopup(message)
})

Then('verify that {string} error message displayed inside the pop up', (message: string) => {
  ehrConnectionPage.verifyErrorPopupMessage(message)
})

Then('verify that copy error message btton should be displayed', () => {
  ehrConnectionPage.verifyCopyErrorButton()
})

When('I click on close buttton to close the error popup', () => {
  ehrConnectionPage.clickCloseErrorPopup()
})

Then('verify that error pop up should be closed', () => {
  ehrConnectionPage.verifyCloseErrorPopup()
})

When('I click on Test API connection option from kabob menu', () => {
  ehrConnectionPage.selectTestApiAction()
})

When('I click on test api connection option from the edit organization drawer', () => {
  ehrConnectionPage.selectTestnnectionFromEditDrawerKabobMenu()
})

When('I apply the filter for the organization', () => {
  ehrConnectionPage.applyOrganizationFilter()
})

When('I apply the {string} filter for the EHR system', (system: string) => {
  ehrConnectionPage.applyEhrSystemFilter(system)
})

Then('verify that {string} ehr system should be displayed into the list', (system: string) => {
  ehrConnectionPage.verifyEhrSystemInList(system)
})

When('I apply the {string} filter for the description', (desc: string) => {
  ehrConnectionPage.applyDescFilter(desc)
})

When('I apply the {string} filter for the status', (status: string) => {
  ehrConnectionPage.applyStatusFilter(status)
})
