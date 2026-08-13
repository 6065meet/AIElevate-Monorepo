import type { DataTable } from '@badeball/cypress-cucumber-preprocessor'
import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import ProvisionsPage from '../../../pages/provisionspage'
import ContractsPage from '../../../pages/contractspage'

const loginPage = new LoginPage()
const dashboardPage = new DashboardPage()
const provisionPage = new ProvisionsPage()
const contractsPage = new ContractsPage()

Before({ tags: '@provision' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
    dashboardPage.verifyPageLoaded()
  })
})

When('verify that cancel button should be displayed in provision drawer', () => {
  provisionPage.verifyCancelButton()
})

When('user enter {string} in provision details textbox', (provision: string) => {
  provisionPage.enterProvisionName(provision)
})

When('user select {string} from the provision plan dropdown', (plan: string) => {
  provisionPage.selectPlanForProvision(plan)
})

When('user click on create provision button to finish the provision creation', () => {
  provisionPage.clickCreateProvisionFinish()
})

When('user click on create provision button', () => {
  provisionPage.clickCreateProvision()
})

When('user apply the plan {string} filter for the provisions', (plan: string) => {
  provisionPage.applyPlanFilterForProvision(plan)
})

Then('verify that provision plan {string} should be displayed into the list', (plan: string) => {
  provisionPage.verifyPlanInProvisions(plan)
})

When('user click on provision filter if it is unchecked', () => {
  provisionPage.clickOnProvisionsIfNotChecked()
})

When('user apply the provision {string} filter for the provisions', (provision: string) => {
  provisionPage.applyProvisionFilterForProvisions(provision)
})

Then('verify that provision {string} should be displayed into the list', (provision: string) => {
  provisionPage.verifyProvisions(provision)
})

Then(
  'verify that below plans should be displayed in provision plan dropdown',
  (dataTable: DataTable) => {
    const expectedFiltersOption = dataTable.raw().flat()
    provisionPage.verifyPlanFilterOptions(expectedFiltersOption)
  }
)

When('user enter {string} in search textbox of provision', (search: string) => {
  provisionPage.enterSearchInProvision(search)
})

Then(
  'verify that {string} error message should be displayed for the provision',
  (provision: string) => {
    provisionPage.verifyProvisionError(provision)
  }
)

When('user click on edit button for provision', () => {
  provisionPage.clickProvision()
})

Then('verify that provisions are sorted in ascending order', () => {
  provisionPage.verifySortProvisions('asc')
})

Then('verify that plan are sorted in ascending order in provision screen', () => {
  provisionPage.verifySortPlan('asc')
})

When('user click on plan header column to sort in ascending order', () => {
  provisionPage.clickOnPlanColumnHeader()
})

When('user click on save changes button from provision drawer', () => {
  provisionPage.clickSaveChanges()
})

When('user click on cancel button from drawer', () => {
  provisionPage.clickCancelFromEditDrawer()
})

Then('verify that drawer should be closed', () => {
  provisionPage.verifyEditDrawerClose()
})

Then('verify that {string} dialog message should be displayed', (message: string) => {
  provisionPage.verifyDialogMessage(message)
})

Then('verify that drawer should be opened', () => {
  provisionPage.verifyProvisionTextboxDisplayed()
})

Then(
  'verify that {string} dialog confirmation sub message should be displayed',
  (message: string) => {
    provisionPage.verifyDeleteDialogSubtitleMessage(message)
  }
)

When('user click on create provision button with request block', () => {
  provisionPage.clickOnCreateProvisionRequestBlock()
})

When('user click on save changes button after blocking netwrok request', () => {
  provisionPage.clickSaveChangesAfterRequestBlock()
})

When('user click on delete provision button from pop up and block the request', () => {
  provisionPage.clickDeleteAfterRequestBlock()
})

When('user enter space {string} in provision details textbox', (text: string) => {
  provisionPage.enterSpaceProvisionName(text)
})

Then('verify that {string} provision error message should be displayed', (provision: string) => {
  provisionPage.verifyCreateProvisionErrorMessage(provision)
})

Then('verify that spaces are trimmed', () => {})
