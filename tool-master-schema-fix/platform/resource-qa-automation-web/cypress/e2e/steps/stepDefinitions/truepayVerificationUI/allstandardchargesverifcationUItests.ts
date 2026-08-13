import type { DataTable } from '@badeball/cypress-cucumber-preprocessor'
import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import AllStandardPage from '../../../pages/allstandardchargespage'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const allStandardPage = new AllStandardPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@AllStandardCharges' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
    dashboardPage.verifyPageLoaded()
  })
})

When('user click on True pay link', () => {
  allStandardPage.clickOnTruePay()
})

When('user clicks on Code Column title', () => {
  allStandardPage.clickOnCodeColumn()
})

Then('verify that Sort order should be ascending for that code column', () => {
  allStandardPage.verifySortCode('asc')
})

Then('verify that Sort order should be descending for that code column', () => {
  allStandardPage.verifySortCode('desc')
})

When('user enter {string} in search textbox of true pay', (search: string) => {
  allStandardPage.enterSearchText(search)
})

Then('verify that count should be displayed beside the search textbox', () => {
  allStandardPage.verifyCount()
})

Then('verify that applied payer filter should be displayed in list', () => {
  allStandardPage.verifyPayerNameLogo('1F')
})

Then('verify that {string} code type should be displayed in list', (text: string) => {
  allStandardPage.verifyCPTName(text)
})

Then('verify that {string} code should be displayed in list', (code: string) => {
  allStandardPage.verifyCode(code)
})

Then('verify that {string} plan should be displayed in list', (plan: string) => {
  allStandardPage.verifyPlan(plan)
})

Then('verify that {string} desc should be displayed in list', (desc: string) => {
  allStandardPage.verifyDesc(desc)
})

Then('verify that {string} methodology should be displayed in list', (method: string) => {
  allStandardPage.verifyMethodology(method)
})

Then('verify that contract should be displayed in list', () => {
  allStandardPage.verifyContract()
})

Then('verify that {string} setting should be displayed in list', (setting: string) => {
  allStandardPage.verifySetting(setting)
})

Then('verify that {string} payer note should be displayed in list', (payerNote: string) => {
  allStandardPage.verifyPayerNote(payerNote)
})

Then('verify that {string} modifiers should be displayed in list', (modifiers: string) => {
  allStandardPage.verifyModifier(modifiers)
})

When('user apply the {string} filter in all standard charges', (payer: string) => {
  allStandardPage.applyPayerFilter(payer)
})

When('user apply the contract filter', () => {
  allStandardPage.applyContractFilter()
})

When('user apply the code {string} filter in all standard charges', (code: string) => {
  allStandardPage.applyCodeFilter(code)
})

When('user click on clear filter if it is visible', () => {
  allStandardPage.clearFilterIfVisible()
})

When('user apply the code type {string} filter in all standard charges', (codeType: string) => {
  allStandardPage.applyCodeTypeFilter(codeType)
})

When('user apply the plan {string} filter in all standard charges', (plan: string) => {
  allStandardPage.applyPlanFilter(plan)
})

When('user click on + icon', () => {
  allStandardPage.clickOnPlusIcon()
})

When(
  'user apply the methodology {string} filter in all standard charges',
  (methodology: string) => {
    allStandardPage.applyMethodologyFilter(methodology)
  }
)

When('user click on X button to clear filter', () => {
  allStandardPage.clickOnClearFilterButton()
})

Then('verify that filter should be cleared', () => {
  allStandardPage.verifyClearFilterButtonNotVisible()
})

When('user click on Estimated Amount filter if it is unchecked', () => {
  allStandardPage.clickOnEstimatedAmountIfNotChecked()
})

When('user click on estimated amount in all standard charges', () => {
  allStandardPage.clickOnEstimatedAmountFilter()
})

Then(
  'verify that below options should be displayed in charges dropdown',
  (dataTable: DataTable) => {
    const expectedFilters = dataTable.raw().flat()
    allStandardPage.verifyFilterOptionVisible(expectedFilters)
  }
)

When('user click on Contracted Rate filter if it is unchecked', () => {
  allStandardPage.clickOnContractedRateIfNotChecked()
})

When('user click on Contracted Rate in all standard charges', () => {
  allStandardPage.clickOnContractedRateFilter()
})

When('user click on minimum charges filter if it is unchecked', () => {
  allStandardPage.clickOnMinimumChargeIfNotChecked()
})

When('user click on minimum charges in all standard charges', () => {
  allStandardPage.clickOnMinimumChargesFilter()
})

When('user click on maximum charges filter if it is unchecked', () => {
  allStandardPage.clickOnMaximumChargeIfNotChecked()
})

When('user click on maximum charges in all standard charges', () => {
  allStandardPage.clickOnMaximumChargesFilter()
})

When('user click on gross charges filter if it is unchecked', () => {
  allStandardPage.clickOnGrossChargeIfNotChecked()
})

When('user click on gross charges in all standard charges', () => {
  allStandardPage.clickOnGrossChargesFilter()
})

When('user click on discount cash filter if it is unchecked', () => {
  allStandardPage.clickOnDiscountCashIfNotChecked()
})

When('user click on discount cash in all standard charges', () => {
  allStandardPage.clickOnDiscountCashFilter()
})

When('user click on standard chargs filter if it is unchecked', () => {
  allStandardPage.clickOnStandardChargesIfNotChecked()
})

When('user click on standard chargs in all standard charges', () => {
  allStandardPage.clickOnStandardChargesFilter()
})

Then(
  'verify that below options should be displayed in standard charges dropdown in percentage',
  (dataTable: DataTable) => {
    const expectedFilters = dataTable.raw().flat()
    allStandardPage.verifyFilterOptionVisible(expectedFilters)
  }
)

When('user search with recently created contract name', () => {
  allStandardPage.enterSearchWithRecentlyCreatedContract()
})

Then(
  'verify that recently created contract should not be present into the all standard charges filter list',
  () => {
    allStandardPage.verifyDeletedContractNotPresentInList()
  }
)

When('user drag the code type and drop before the payer column', () => {
  allStandardPage.dragAndDropCodeTypeColumn()
})

Then('verify that column order should be changed in all standard charges', () => {
  allStandardPage.validateAllStandardChargesHeaderColumnOrder()
})

When('verify that Estimated Amount column should be displayed in pinned section', () => {
  allStandardPage.verifyPinEstimatedColumn()
})

Then('verify that plan column should be displayed in pinned section', () => {
  allStandardPage.verifyPinPlanColumn()
})

When('user uncheck the payer column', () => {
  allStandardPage.clickPayerColumnCheckbox()
})
