import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import PayersPage from 'cypress/e2e/pages/payerspage'
import type { DataTable } from '@badeball/cypress-cucumber-preprocessor'

const loginPage = new LoginPage()
const payersPage = new PayersPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@payers' }, () => {
  cy.session('microsoft-login-session', () => {
    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
    dashboardPage.verifyPageLoaded()
  })
})

When('user click on Payers tab', () => {
  payersPage.clickPayers()
})

When('user click on Kabob menu of payer', () => {
  payersPage.clickKabobMenuOfPayer()
})

Then('verify that below options should be displayed', (dataTable: DataTable) => {
  const expectedFilters = dataTable.raw().flat()
  payersPage.verifyFilterOptions(expectedFilters)
})

Then('verify that option should not be displayed', (dataTable: DataTable) => {
  const expectedFilters = dataTable.raw().flat()
  payersPage.verifyFilterOptionNotVisible(expectedFilters)
})

When('user clicks on payer column title', () => {
  payersPage.clickOnPayerColumn()
})

Then('verify that Sort order should be descending for that payer column', () => {
  payersPage.verifySortPayer('desc')
})

Then('verify that Sort order should be ascending for that payer column', () => {
  payersPage.verifySortPayer('asc')
})

Then('verify that sort order should reset for that payer column', () => {
  payersPage.verifySortingResetForPayerColumn()
})

When('verify that payer name column should be in ascending order', () => {
  payersPage.ensurePayerColumnSorted('asc')
})

When('verify that column should be in descending order', () => {
  payersPage.ensurePayerColumnSorted('desc')
})

When('user clicks on payer id column title', () => {
  payersPage.clickOnPayerId()
})

Then('verify that Sort order should be ascending for that payer id column', () => {
  payersPage.verifySortPayerId('asc')
})

Then('verify that Sort order should be descending for that payer id column', () => {
  payersPage.verifySortPayerId('desc')
})

Then('verify that sort order should reset for that payer id column', () => {
  payersPage.verifySortingResetForPayerIdColumn()
})
