import { Before, type DataTable, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import ContractsPage from '../../../pages/contractspage'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const contractsPage = new ContractsPage()
const dashboardPage = new DashboardPage()

Before({ tags: '@Contracts' }, () => {
  cy.session('internal-login-session', () => {
    loginPage.visit()
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail()
    loginPage.clickInternalContinueWithEmail()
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

Then('verify that recently created contract should be displayed into list', () => {
  contractsPage.verifyContractInList()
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
    contractsPage.verifyColumnsInRightSideGrid(expectedColumns)
  }
)

When('user click on column from right side grid', () => {
  contractsPage.clickColumnFromGrid()
})

Then('verify that code type column should be in ascending order', () => {
  contractsPage.verifySortCodeType('asc')
})

Then('verify that contract page should be opened and title should be displayed', () => {
  contractsPage.verifyContractPageOpen()
})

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

When('user click on create contract button', () => {
  contractsPage.clickCreateContract()
})

When('user enter {string} in contract name textbox', (contractName: string) => {
  contractsPage.enterContractName(contractName)
})

When('user select {string} payer from payer dropdown', (payerName: string) => {
  contractsPage.selectPayer(payerName)
})

When('user select recently create ehr from Organization dropdown', () => {
  contractsPage.selectOrganization()
})

When('user select today date in Effective date textbox', () => {
  contractsPage.selectTodayFromEffectiveDate()
})

When('user select tomorrow date in end date textbox', () => {
  contractsPage.selectTomorrowEndDate()
})

When('user upload the Standard Charges file', () => {
  contractsPage.uploadStandardCharges()
})

When('user click on create contract button to complete the contract creation', () => {
  contractsPage.clickCompleteCreateContract()
})

When('user click on go to contract button', () => {
  contractsPage.clickGoToContractButton()
})

When('user click on active contract button', () => {
  contractsPage.clickActiveContractButton()
})

When('user click on confrim and activate new contract', () => {
  contractsPage.clickConfrimAndActiveNewContract()
})

Then('verify that {string} contract title should be displayed', (title: string) => {
  contractsPage.verifyCreateContractTitle(title)
})

Then(
  'verify that {string} contract description should be displayed below title',
  (desc: string) => {
    contractsPage.verifyCreateContractDesc(desc)
  }
)

Then('verify breadcrumb path as {string}', (breadcrumbPath: string) => {
  const expectedItems = breadcrumbPath.split('>').map(item => item.trim())

  contractsPage.verifyBreadcrumb(expectedItems)
})

Then(
  'verify that {string} section header should be displayed in contract screen',
  (header: string) => {
    contractsPage.verifyHeaderSection(header)
  }
)

Then(
  'verify that {string} section header should be displayed for the upload contract section',
  (header: string) => {
    contractsPage.verifyHeaderSection(header)
  }
)

Then('verify that {string} field message for contract field', (expectedMessage: string) => {
  contractsPage.verifyContractFieldValidationMessage(expectedMessage)
})

Then('verify that {string} field message for the Payer', (expectedMessage: string) => {
  contractsPage.verifyPayerFieldValidationMessage(expectedMessage)
})

Then('verify that {string} field message for the Organization', (expectedMessage: string) => {
  contractsPage.verifyOrgnizationFieldValidationMessage(expectedMessage)
})

Then('verify that {string} field message for the Effective date', (expectedMessage: string) => {
  contractsPage.verifyEffectiveDateFieldValidationMessage(expectedMessage)
})

Then('verify that {string} field message for the end date', (expectedMessage: string) => {
  contractsPage.verifyEndDateFieldValidationMessage(expectedMessage)
})

When('user enter {string} in payer search textbox', (searchText: string) => {
  contractsPage.enterPayerInPayerSearch(searchText)
})

Then('verify that only {string} should be displayed into the list', (payer: string) => {
  contractsPage.verifyPayerInSearchSuggestion(payer)
})

Then('verify that {string} error message displayed if payer is not found', (message: string) => {
  contractsPage.verifyNoResultMessage(message)
})

Then(
  'verify that EHR count should be matched with the organization dropdown in contract screen',
  () => {
    contractsPage.verifyOrgnizationCount()
  }
)

When('user click on download csv template', () => {
  contractsPage.clickCSVDownload()
})

When('user click on download csv template with block state', () => {
  contractsPage.clickCSVFailedDownload()
})

When('user click on effective date calendar component', () => {
  contractsPage.clickEffectiveDateCalendarIcon()
})

Then('verify that calendar should be opened', () => {
  contractsPage.verifyOpenCalendar()
})

When('user click on end date calendar component', () => {
  contractsPage.clickEndDateCalendarIcon()
})

When('user enter {string} in effective date textbox', (date: string) => {
  contractsPage.enterEffectiveDate(date)
})

When('user enter {string} in end date textbox', (date: string) => {
  contractsPage.enterEndDate(date)
})

When('user click on cancel button to close the contract creation screen', () => {
  contractsPage.clickCancelButton()
})

When('user search with recently created contract name in contract screen', () => {
  contractsPage.enterContractNameWithRecentlyCreatedInSearch()
})

Then('verify that {string} should be displayed into list', (name: string) => {
  contractsPage.verifyContractInListWithName(name)
})

When('user click on {string} contract option from kabob menu', (option: string) => {
  contractsPage.clickKabobMenu()
  contractsPage.clickOptionFromKabobMenu(option)
})

When('user enter {string} text into the deactivate contract textbox', (text: string) => {
  contractsPage.enterDeactivateText(text)
})

When('user click on deactivate contract button', () => {
  contractsPage.clickDeactivatePopUpButton()
})

When('verify that deactivate contract button should be stay disabled', () => {
  contractsPage.verifyDisableDeactivateButton()
})

When('verify that {string} status for that contract should be displayed', (status: string) => {
  contractsPage.verifyStatusInListPage(status)
})

When('user click on cancel button from deactivate contract pop up', () => {
  contractsPage.clickCancelButtonFromDeactivatePopup()
})

Then('verify that contract activation page should be opened', () => {
  contractsPage.verifySearchInContractActivationPage()
})

Then('verify that contract list page should be opened', () => {
  contractsPage.verifySearchInListPage()
})

Then('verify that {string} label should be displayed in pop up', (title: string) => {
  contractsPage.verifyActivateContractPopupLabel(title)
})

Then('verify that {string} pop up subtitle should be displayed', (subtitle: string) => {
  contractsPage.verifyActivateContractPopupSubHeader(subtitle)
})

Then('verify that cancel button should be dispalyed', () => {
  contractsPage.verifyCancelButton()
})

When('user click on cancel button from activate contract screen', () => {
  contractsPage.clickCancelButtonFromPopup()
})

Then('verify that contract should not be activated and status is {string}', (status: string) => {
  contractsPage.verifyContractNotActivated(status)
})

When('user click on recently created contract name', () => {
  contractsPage.clickContractNameFromList()
})

When('user select yesterday date in Effective date textbox', () => {
  contractsPage.selectYesterdayEffectiveDate()
})

When('user select yesterday date in end date textbox', () => {
  contractsPage.selectYesterdayEndDate()
})

When('user run the cron job to set the contract expired', () => {
  contractsPage.triggerCronJobToExpireContract()
})

When('verify that active contract button should not be displayed', () => {
  contractsPage.verifyActiveContractButtonNotVisible()
})

Then('verify that {string} option should be displayed in kabob menu', (option: string) => {
  contractsPage.clickKabobMenu()
  contractsPage.verifyDeleteOptionInKabobMenu(option)
})

When('user enter {string} in delete confirmation textbox', (text: string) => {
  contractsPage.enterDeleteConfirmationText(text)
})

When('user click on delete contract button from pop up', () => {
  contractsPage.clickDeleteConfirmationButton()
})

Then('verify that contract count reduce by 1', () => {
  contractsPage.expectContractCountDecreasedByOne()
})

When('user get the contracts count', () => {
  contractsPage.captureInitialContractCount()
})

When('user click on delete contract button from pop up and block the request', () => {
  contractsPage.clickDeleteConfirmationButtonAfterBlockAPI()
})

Then(
  'verify that {string} error message dsplayed while contract deletation failed',
  (message: string) => {
    contractsPage.verifyDeleteErrorMessage(message)
  }
)

Then('verify that {string} alert description should be displayed', (desc: string) => {
  contractsPage.verifyAlertDesc(desc)
})

Then('verify that confirmation text {string} should be displayed', (message: string) => {
  contractsPage.verifyConfirmText(message)
})

When('user click on cancel button from delete contract pop up', () => {
  contractsPage.clickCancelButtonFromContractDeletePopup()
})

Then('verify that contract should be displayed into the list', () => {
  contractsPage.verifyContractNameInList()
})

When('verify that delete modal should be closed', () => {
  contractsPage.verifyCloseDeleteModal()
})

When('user click on browser back button', () => {
  contractsPage.clickBorwserBackButton()
})

When('user click on delete option from drawer kabob menu', () => {
  contractsPage.clickDrawerKabobMenu()
  contractsPage.clickDeleteOptionFromDrawerKabobMenu()
})

Then('verify that Contracts tab should be displayed', () => {
  contractsPage.verifyContractsTab()
})

When('user apply the contract {string} status filter', (status: string) => {
  contractsPage.applyStatusFilter(status)
})

When('user click on clear all filters', () => {
  contractsPage.clickClearAllFilter()
})

Then('verify that applied filter should be removed', () => {
  contractsPage.verifyAllContract()
})

Then('verify that checkboxes should be displayed beside column name', () => {
  contractsPage.verifyColumnCheckbox()
})

Then('verify that drag icon should be displayed', () => {
  contractsPage.verifyDragHandle()
})

Then('verify that column name should be displayed', () => {
  contractsPage.verifyColumnName()
})

When('user drag the payer column and drop before the organization column', () => {
  contractsPage.dragPayerToOrganization()
})

Then('verify that column order should be changed', () => {
  contractsPage.validateOrderForHeaderColumn()
})

When('user click on kabob menu that is placed beside the column {string}', (columnName: string) => {
  contractsPage.clickKabobMenuForPayer(columnName)
})

When('user click on {string} option', (option: string) => {
  contractsPage.clickOnOptionForHeaderColumn(option)
})

Then('verify that Payer column should be displayed in pinned section', () => {
  contractsPage.verifyPayerPinnedColumn()
})

Then('verify that organization column should be displayed in pinned section', () => {
  contractsPage.verifyOrganizationPinnedColumn()
})

Then('verify that payer column should be displayed in contract page', () => {
  contractsPage.verifyContractColumnHeader()
})
