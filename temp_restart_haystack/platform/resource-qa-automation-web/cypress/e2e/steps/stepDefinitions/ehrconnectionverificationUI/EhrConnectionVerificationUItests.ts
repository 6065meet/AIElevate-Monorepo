import { Before, After, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import EhrConnectionPage from 'cypress/e2e/pages/ehrconnectionautomationpage'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'

const loginPage = new LoginPage()
const ehrConnectionPage = new EhrConnectionPage()
const dashboardPage = new DashboardPage()

Before(() => {
  Cypress.env('DO_EHR_CLEANUP', false)
})

Before({ tags: '@ehrconnectionautomation' }, () => {
  Cypress.env('DO_EHR_CLEANUP', true)

  cy.session('microsoft-login-session', () => {
    // ensure no cached sessions are restored
    cy.then(Cypress.session.clearAllSavedSessions)
    cy.then(Cypress.session.clearCurrentSessionData)

    cy.clearCookies()
    cy.clearLocalStorage()
    cy.clearAllSessionStorage()

    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
    dashboardPage.verifyPageLoaded()
  })
})

When('I click on the EHR Connection section link', () => {
  ehrConnectionPage.clickEHRConnectionSection()
})

Then('I should see the EHR Connection page title as {string}', (expectedTitle: string) => {
  ehrConnectionPage.verifyEHRConnectionTitle(expectedTitle)
})

Then('I should see the page instructions as {string}', (expectedText: string) => {
  ehrConnectionPage.verifyPageInstructions(expectedText)
})

When('I click on the Create Organization button', () => {
  ehrConnectionPage.clickCreateOrganizationButton()
})

Then('I should see the Create Organization dialog title as {string}', (expectedTitle: string) => {
  ehrConnectionPage.verifyCreateOrganizationDialogTitle(expectedTitle)
})

Then(
  'I should see the Create Organization dialog description as {string}',
  (expectedDescription: string) => {
    ehrConnectionPage.verifyCreateOrganizationDialogDescription(expectedDescription)
  }
)

When('I click on the Transfer Frequency dropdown', () => {
  ehrConnectionPage.clickTransferFrequencyDropdown()
})

Then('I should see the following Transfer Frequency {string}', (expectedOption: string) => {
  ehrConnectionPage.verifyTransferFrequencyOptions(expectedOption)
})

When('I enter a space in the Organization Name field', () => {
  ehrConnectionPage.enterInvalidOrganizationName()
})

Then('I should see the Organization Name error as {string}', (expectedMessage: string) => {
  ehrConnectionPage.verifyOrganizationNameError(expectedMessage)
})

Then(
  'verify that last updated column should not be empty for connection id {string}',
  (connectionId: string) => {
    ehrConnectionPage.verifyLastUpdatedColumnNotEmpty(connectionId)
  }
)

When('I enter organization name {string}', (name: string) => {
  ehrConnectionPage.enterOrganizationName(name)
})

When('I enter duplicate organization name {string}', (name: string) => {
  ehrConnectionPage.enterDuplicateOrganizationName(name)
})

When('I enter description {string}', (desc: string) => {
  ehrConnectionPage.enterDescription(desc)
})

When('I select transfer frequency as {string}', (freq: string) => {
  ehrConnectionPage.selectTransferFrequency(freq)
})

When('I select admin', () => {
  ehrConnectionPage.selectAdmin()
})

When('I select vendor as {string}', (vendor: string) => {
  ehrConnectionPage.selectVendor(vendor)
})

When('I click on the Next button in the Create Organization dialog', () => {
  ehrConnectionPage.clickNext()
})

Then('the Connect to EHR System dialog should be displayed', () => {
  ehrConnectionPage.verifyEhrDialogVisible()
})

When('I enter domain or IP address', () => {
  ehrConnectionPage.enterDomainOrIp()
})

When('I enter domain or IP address {string}', (domian: string) => {
  ehrConnectionPage.enterDomainOrIpWithArgument(domian)
})

When('I enter port', () => {
  ehrConnectionPage.enterPort()
})

When('I enter port {string}', (port: string) => {
  ehrConnectionPage.enterPortWithArgument(port)
})

When('I enter database name', () => {
  ehrConnectionPage.enterDatabase()
})

When('I enter username', () => {
  ehrConnectionPage.enterUsername()
})

When('I enter username {string}', (username: string) => {
  ehrConnectionPage.enterUsernamWithArgument(username)
})

When('I enter password for Create Organization', () => {
  ehrConnectionPage.enterPasswordFromEnv()
})

Then('I click on the Test Connection button', () => {
  ehrConnectionPage.clickTestConnection()
})

When('I click on the Back button in EHR dialog', () => {
  ehrConnectionPage.clickBack()
})

Then('I should see the "Connection Success" message', () => {
  ehrConnectionPage.verifyConnectionSuccess()
})

Then('I click on the Complete Setup button', () => {
  ehrConnectionPage.clickCompleteSetupButton()
})

Then('I should see the success toaster for organization creation', () => {
  ehrConnectionPage.verifyToast()
})

Then('I should see error message {string}', (expectedMessage: string) => {
  ehrConnectionPage.verifyDuplicateOrganizationError(expectedMessage)
})

When('I select the delete action', () => {
  ehrConnectionPage.selectDeleteAction()
})

Then('I should see the Delete Organization dialog', () => {
  ehrConnectionPage.verifyDeleteOrganizationDialogVisible()
})

When('I confirm delete by clicking Next in the dialog', () => {
  ehrConnectionPage.confirmDeleteNext()
})

When('I click on cancel button', () => {
  ehrConnectionPage.clickCancelButton()
})

Then('the Delete Organization button should be disabled', () => {
  ehrConnectionPage.verifyDeleteButtonDisabled()
})

When('I type {string} in the confirmation field', (deleteText: string) => {
  ehrConnectionPage.enterDeleteConfirmationText(deleteText)
})

Then('the Delete Organization button should be enabled', () => {
  ehrConnectionPage.verifyDeleteButtonEnabled()
})

When('I click the Delete Organization button', () => {
  ehrConnectionPage.clickDeleteOrganizationButton()
})

Then('I should see a success toast', () => {
  ehrConnectionPage.verifyToast()
})

Then(
  'verify that status column should not be empty for connection id {string}',
  (connectionId: string) => {
    ehrConnectionPage.verifyStatusColumnNotEmpty(connectionId)
  }
)

Then('verify connection status is displayed with a visual indicator', () => {
  ehrConnectionPage.verifyColorForHealthyStatus()
})

When('I click on orgnization name dropdown', () => {
  ehrConnectionPage.clickOnOrgDropdown()
})

When('I enter {string} in filter textbox', (orgName: string) => {
  ehrConnectionPage.enterOrgNameinFilterTextbox(orgName)
})

Then('verify that only {string} should be displayed in list', (orgName: string) => {
  ehrConnectionPage.verifyOrgNameInList(orgName)
})

Then('verify that {string} error message should be displayed', (errorMessage: string) => {
  ehrConnectionPage.verifyErrorMessage(errorMessage)
})

Then(
  'verify that {string} error for invalid entry message should be displayed',
  (message: string) => {
    ehrConnectionPage.verifyInvalidDeleteErrorText(message)
  }
)

When('I open the edit menu for {string} ehr connection', (connectionName: string) => {
  ehrConnectionPage.clickOnEhrConnection(connectionName)
})

When('I select the Test connection action for connection {string}', (connectionName: string) => {
  ehrConnectionPage.selectTestConnectionAction(connectionName)
})

When('I click on edit option', () => {
  ehrConnectionPage.selectEditAction()
})

Then('verify that edit EHR connection page should be opened', () => {
  ehrConnectionPage.verifyEditOrgnizationTitle()
})

Then(
  'verify that edit ehr connection field with value {string} should be displayed',
  (ehrConnectionName: string) => {
    ehrConnectionPage.verifyEditOrgName(ehrConnectionName)
  }
)

Then('verify that {string} transfer frequency should be displayed', (frequency: string) => {
  ehrConnectionPage.verifyEditTransferFrequency(frequency)
})

Then(
  'verify that edited ehr connection {string} should be displayed into the list',
  (ehrConnectionName: string) => {
    ehrConnectionPage.verifyOrgNameOnListPage(ehrConnectionName)
  }
)

When('I click on the Save changes button', () => {
  ehrConnectionPage.clickSaveChangesButton()
})

Then('I click on the Test Connection button and see the {string} message', (error: string) => {
  ehrConnectionPage.clickOnTestConnectionAndValidateError(error)
})

When('I select the Test connection option', () => {
  ehrConnectionPage.selectTestAction()
})

When('I click on edit button from test connection', () => {
  ehrConnectionPage.clickOnEditFromTestConnection()
})

When('I wait for {float} seconds', (wait: number) => {
  cy.wait(wait * 1000)
})

When('I click on the Save changes button from test connection', () => {
  ehrConnectionPage.clickOnSaveChangesFromTestConnection()
})

When('I click on kabob menu for EHR connection {string}', (ehrConnection: string) => {
  ehrConnectionPage.clickOnKabobMenu(ehrConnection)
})

Then('verify that {string} notes option should be displayed', (label: string) => {
  ehrConnectionPage.verifyNotesLabel(label)
})

When('I click on EHR Notes option', () => {
  ehrConnectionPage.clickOnEHRNotesOption()
})

Then('verify that {string} notes title should be displayed', (title: string) => {
  ehrConnectionPage.verifyNoteDialogBoxTitle(title)
})

Then('verify that {string} notes desc should be displayed', (desc: string) => {
  ehrConnectionPage.verifyNotesDialogboxDesc(desc)
})

Then('verify that Enable EHR notes button should be displayed', () => {
  ehrConnectionPage.verifyNotesButton()
})

Then('verify that cancel button should be displayed in notes dialog box', () => {
  ehrConnectionPage.VerifyNotesCancelButton()
})

When('I click on cancel button from notes dialog box', () => {
  ehrConnectionPage.clickOnCancelButton()
})

Then('verify that notes dialog box should be closed', () => {
  ehrConnectionPage.verifyNotesDialogClose()
})

When('I click ehr note button', () => {
  ehrConnectionPage.ClickOnNotesButton()
})

When('verify that Disable EHR notes button should be displayed', () => {
  ehrConnectionPage.verifyNotesButton()
})

When('I click on kabob menu for EHR connection', () => {
  ehrConnectionPage.clickOnKabobMenuForNewlyCreatedEHR()
})

When('I click on cancel button to close the ehr modal', () => {
  ehrConnectionPage.clickOnTestConnectionCancelButton()
})

Then('verify that test connection dialog box should be closed', () => {
  ehrConnectionPage.verifyTestConnectionDialogClose()
})

When('I click on the Test Connection button from test connection screen', () => {
  ehrConnectionPage.clickOnTestConnectionButton()
})

Then('verify that {string} error message should be displayed for ip address', (message: string) => {
  ehrConnectionPage.verifyIpErrorMessage(message)
})

When('I wait for loading animation should be disappear', () => {
  ehrConnectionPage.waitForLoadingAnimationDisappear()
})

Then(
  'verify that {string} error message should be displayed for port number',
  (message: string) => {
    ehrConnectionPage.verifyPortErrorMessage(message)
  }
)

Then(
  'verify that {string} error message should be displayed for username',
  (usernameError: string) => {
    ehrConnectionPage.verifyUsernameErrorMessage(usernameError)
  }
)

When('I enter password {string}', (passowrd: string) => {
  ehrConnectionPage.enterIncorrectPassword(passowrd)
})

Then(
  'verify that {string} error message should be displayed for password',
  (passwordError: string) => {
    ehrConnectionPage.verifypasswordErrorMessage(passwordError)
  }
)

When('I click on contact support link', () => {
  ehrConnectionPage.clickOnContactSupportLink()
})

Then('verify that contact support page should be opened', () => {
  ehrConnectionPage.verifyAilevateSupportPage()
})

Then('I should see the {string} below the connection error', (statusCode: string) => {
  ehrConnectionPage.verifyStatusCode(statusCode)
})

When('I click on error status code', () => {
  ehrConnectionPage.clickStatusCodeButton()
})

Then('I should see the reason {string} below status code', (reasonMessage: string) => {
  ehrConnectionPage.verifyReasonForConnectionFail(reasonMessage)
})

Then('verify that I should see the loading animation', () => {
  ehrConnectionPage.verifyLoadingAnimation()
})

Then('verify that organization name textbox should be empty', () => {
  ehrConnectionPage.verifyEmptyOrgName()
})

When('I click on back button to close ehr modal', () => {
  ehrConnectionPage.clickBackButton()
})

Then('verify that {string} frequency should be displayed as selected', (frequncy: string) => {
  ehrConnectionPage.verifySelectFrequency(frequncy)
})

Then('verify that domain or IP address textbox should be empty', () => {
  ehrConnectionPage.verifyDomainOrIpEmpty()
})

Then('verify that Ehr connection modal should be closed', () => {
  ehrConnectionPage.verifyCloseEhrConnectionModal()
})

When('I click on the Complete Setup button with intercept the api', () => {
  ehrConnectionPage.clickOnCompleteSetupButtonWithInterceptApi()
})

Then(
  'verify that {string} message should be displayed after connection failed',
  (errorHeader: string) => {
    ehrConnectionPage.verifyEhrErrorTitle(errorHeader)
  }
)

Then(
  'verify that {string} error message should be displayed after connection failed',
  (errorDesc: string) => {
    ehrConnectionPage.verifyEHrErroDesc(errorDesc)
  }
)

Then('verify that created organization name should be displayed into the list', () => {
  ehrConnectionPage.verifyCreateEhrInList()
})

Then('verify that orgnization name field should not be editable in complete setup dialog', () => {
  ehrConnectionPage.verifyOrgNameDisabledInCompleteSetupDialog()
})

Then('verify that description field should not be editable in complete setup dialog', () => {
  ehrConnectionPage.verifyDescriptionDisabledInCompleteSetupDialog()
})

Then('verify that transfer frequency field should not be editable in complete setup dialog', () => {
  ehrConnectionPage.verifyTransferFrequencyDisabledInCompleteSetupDialog()
})

Then('verify that admin field should not be editable in complete setup dialog', () => {
  ehrConnectionPage.verifyAdminDisabledInCompleteSetupDialog()
})

Then('verify that vendor field should not be editable in complete setup dialog', () => {
  ehrConnectionPage.verifyVendorDisabledInCompleteSetupDialog()
})

Then(
  'verify that domain or IP address field should not be editable in complete setup dialog',
  () => {
    ehrConnectionPage.verifyDomainOrIpDisabledInCompleteSetupDialog()
  }
)

Then('verify that port field should not be editable in complete setup dialog', () => {
  ehrConnectionPage.verifyPortDisabledInCompleteSetupDialog()
})

Then('verify that database name field should not be editable in complete setup dialog', () => {
  ehrConnectionPage.verifyDatabaseDisabledInCompleteSetupDialog()
})

Then('verify that username field should not be editable in complete setup dialog', () => {
  ehrConnectionPage.verifyUsernameDisabledInCompleteSetupDialog()
})

Then('verify that password field should not be editable in complete setup dialog', () => {
  ehrConnectionPage.verifyPasswordDisabledInCompleteSetupDialog()
})

Then('verify that domain or IP address field should not be editable', () => {
  ehrConnectionPage.verifyDomainOrIpDisabled()
})

When('I click on the X button in Assign or Create Admins field', () => {
  ehrConnectionPage.clickOnXButtonInAssignOrCreateAdminsField()
})

Then(
  'verify that selected admin email {string} should be removed from the field',
  (email: string) => {
    ehrConnectionPage.verifyAdminEmailRemoved(email)
  }
)

When('I click on the X button in Assign or Create Admins field textbox', () => {
  ehrConnectionPage.clickOnFieldXButtonInAssignOrCreateAdminsField()
})

Then(
  'verify that both admin emails {string} and {string} are displayed in the EHR connection details page',
  (email1: string, email2: string) => {
    ehrConnectionPage.verifyAdminEmailPresent(email1)
    ehrConnectionPage.verifyAdminEmailPresent(email2)
  }
)

When('I enter new admin account {string}', (email: string) => {
  ehrConnectionPage.enterEmailAndSelectAdmin(email)
})

Then(
  'verify that create {string} and {string} should be displayed below step number',
  (stepNumber: string, stepName: string) => {
    ehrConnectionPage.verifyCreateStepNumberAndName(stepNumber, stepName)
  }
)

Then(
  'verify that connect {string} and {string} should be displayed below step number',
  (stepNumber: string, stepName: string) => {
    ehrConnectionPage.verifyConnectStepNumberAndName(stepNumber, stepName)
  }
)

Then(
  'verify that confirm {string} and {string} should be displayed below step number',
  (stepNumber: string, stepName: string) => {
    ehrConnectionPage.verifyConfirmStepNumberAndName(stepNumber, stepName)
  }
)

When('I enter the {string} in the admin field search textbox', (email: string) => {
  ehrConnectionPage.enterEmailInAdminFieldSearchBox(email)
})

Then('verify that {string} should be displayed in the admin dropdown list', (message: string) => {
  ehrConnectionPage.verifyNoResultsInAdminDropdown(message)
})

Then(
  'verify that next button should not be displayed until test connection sends success message',
  () => {
    ehrConnectionPage.verifyNextButtonNotPresent()
  }
)

Then(
  'verify that test connection button should be displayed even if there no changes were made in step 2',
  () => {
    ehrConnectionPage.verifyTestConnectionButtonPresent()
  }
)

Then('verify that next button should be displayed after successful test connection', () => {
  ehrConnectionPage.verifyNextButtonPresent()
})

Then('verify that domain or IP address field should be populated with {string}', (ip: string) => {
  ehrConnectionPage.verifyDomainOrIpValue(ip)
})

Then('verify that port field should be populated with {string}', (port: string) => {
  ehrConnectionPage.verifyPortValue(port)
})

Then('verify that database name field should be populated with {string}', (dbName: string) => {
  ehrConnectionPage.verifyDatabaseValue(dbName)
})

Then('verify that username field should be populated with {string}', (username: string) => {
  ehrConnectionPage.verifyUsernameValue(username)
})

Then(
  'verify that password field should not be auto populated and should be empty in edit Ehr connection test connection screen',
  () => {
    ehrConnectionPage.verifyPasswordEmptyInEditEhrConnection()
  }
)

afterEach(() => {
  if (Cypress.spec.name === 'EHRConnectionVerificationUITests.feature') {
    return ehrConnectionPage.deleteEhrFromAPI()
  }
})
