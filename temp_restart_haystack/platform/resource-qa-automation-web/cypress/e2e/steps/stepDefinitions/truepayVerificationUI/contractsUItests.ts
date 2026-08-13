import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import { DataTable } from '@badeball/cypress-cucumber-preprocessor'
import ContractsPage from 'cypress/e2e/pages/contractspage'

const loginPage = new LoginPage()
const contractsPage = new ContractsPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@Contracts' }, () => {
  cy.session('microsoft-login-session', () => {
    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
    dashboardPage.verifyPageLoaded()
  })
})

When('user click on contracts link', () => {
  contractsPage.clickOnContractsTab()
})

Then('verify that below columns should be displayed', (dataTable: DataTable) => {
  const expectedColumns = dataTable.raw().flat()
  contractsPage.verifyColumns(expectedColumns)
})

When('user apply the {string} payer filter', (payer: string) => {
  contractsPage.applyPayerFilter(payer)
})

Then('verify that {string} should be displayed into the payer list column', (payer: string) => {
  contractsPage.verifyPayerInList(payer)
})

Then('verify that {string} should not be displayed into the payer list column', (payer: string) => {
  contractsPage.verifyPayerNotInList(payer)
})

When('user enter {string} in contract name search textbox', (contractName: string) => {
  contractsPage.enterContractNameInSearch(contractName)
})

Then('verify that {string} should be displayed into list', (contractName: string) => {
  contractsPage.verifyContractInList(contractName)
})

When('user click on X icon to remove the filter', () => {
  contractsPage.clickOnFilterClearIcon()
})

When('user click on contract name', () => {
  contractsPage.clickOnContractName()
})

Then('verify that Methodology icon should be displayed', () => {
  contractsPage.verifyMethodologyIcon()
})

Then(
  'verify that below fields should be displayed in contracts - Standard Charges',
  (dataTable: DataTable) => {
    const expectedColumns = dataTable.raw().flat()
    contractsPage.verifyContractsStandandardChargesColumns(expectedColumns)
  }
)

When('user click on column from right side grid', () => {
  contractsPage.clickColumnFromGrid()
})

Then('verify that Code type column should be disabled', () => {
  contractsPage.verifyCodeTypeDisable()
})

Then('verify that code type column should be in ascending order', () => {
  contractsPage.verifySortCodeType('asc')
})

Then(
  'verify that contract page should be opened and title {string} should be displayed',
  (title: string) => {
    contractsPage.verifyContractPageOpen(title)
  }
)

Then('verify that below options should be displayed in opened contract', (dataTable: DataTable) => {
  const expectedColumns = dataTable.raw().flat()
  contractsPage.verifyOptionsInOpenContract(expectedColumns)
})

When('user click on Modifiers tab', () => {
  contractsPage.clickOnModifiers()
})

Then('verify that Add Modifiers button should be visible', () => {
  contractsPage.verifyAddModifiersButton()
})

Then('verify that plus icon should be displayed beside filter option in Modifiers screen', () => {
  contractsPage.verifyAddFilterButton()
})

Then('verify that Columns should be displayed', () => {
  contractsPage.verifyColumnButton()
})

When('user enter {string} in Modifier search textbox', (modifier: string) => {
  contractsPage.enterModifierInSearch(modifier)
})

When('user click on Provisions tab', () => {
  contractsPage.clickProvisions()
})

Then('verify that Modifier search textbox should be empty', () => {
  contractsPage.verifyEmptyModifierSearchTextBox()
})

When('user click on Provisions tab from main Contract screen', () => {
  contractsPage.clickProvisionsTabFromContract()
})

When('user apply the plan {string} filter for the provisions', (plan: string) => {
  contractsPage.applyPlanFilterForProvision(plan)
})

Then('verify that provision plan {string} should be displayed into the list', (plan: string) => {
  contractsPage.verifyPlanInProvisions(plan)
})

When('user click on provision filter if it is unchecked', () => {
  contractsPage.clickOnProvisionsIfNotChecked()
})

When('user apply the provision {string} filter for the provisions', (provision: string) => {
  contractsPage.applyProvisionFilterForProvisions(provision)
})

Then('verify that provision {string} should be displayed into the list', (provision: string) => {
  contractsPage.verifyProvisions(provision)
})

Then(
  'verify that below plans should be displayed in provision plan dropdown',
  (dataTable: DataTable) => {
    const expectedFiltersOption = dataTable.raw().flat()
    contractsPage.verifyPlanFilterOptions(expectedFiltersOption)
  }
)

When('user enter {string} in search textbox of provision', (search: string) => {
  contractsPage.enterSearchInProvision(search)
})

Then(
  'verify that {string} error message should be displayed for the provision',
  (provision: string) => {
    contractsPage.verifyProvisionError(provision)
  }
)

When('user click on create provision button', () => {
  contractsPage.clickCreateProvision()
})

When('user click on edit button for provision {string}', (provison: string) => {
  contractsPage.clickProvision(provison)
})

Then('verify that provisions are sorted in ascending order', () => {
  contractsPage.verifySortProvisions('asc')
})

Then('verify that plan are sorted in ascending order in provision screen', () => {
  contractsPage.verifySortPlan('asc')
})

When('user click on plan header column to sort in ascending order', () => {
  contractsPage.clickOnPlanColumnHeader()
})
