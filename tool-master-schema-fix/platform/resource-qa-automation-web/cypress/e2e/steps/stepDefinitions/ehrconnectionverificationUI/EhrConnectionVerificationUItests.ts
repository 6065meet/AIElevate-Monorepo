import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import EhrConnectionPage from '../../../pages/ehrconnectionautomationpage'
import LoginPage from '../../../pages/loginpage'
import APIHelper from '../../../utils/apihelper'

const loginPage = new LoginPage()
const ehrConnectionPage = new EhrConnectionPage()
const dashboardPage = new DashboardPage()
const apiHelper = new APIHelper()

Before({ tags: '@ehrconnectionautomation' }, () => {
  // Session id MUST match the one used by the Dashboard step file
  // (`internal-login-session`). Previously this was the typo
  // `intenral-user-login-session` which caused Cypress to treat the EHR and
  // Dashboard logins as two separate sessions, doubling the number of Microsoft
  // Entra logins per pipeline run. Under 3 parallel runs on
  // `qa-dev-playground` this contention slowed the cy.session login enough
  // that the cucumber preprocessor's lifecycle emitted `cy.task()` calls
  // outside an active Cypress queue, corrupting the state machine and
  // producing the `Unexpected state in afterSpecHandler` failure at end of run.
  // Sharing the session halves Entra round-trips and removes the contention.
  cy.session(
    'internal-login-session',
    () => {
      loginPage.visit()
      loginPage.clickContinueWithInternalLogin()
      loginPage.createUserAndEnterUserEmail()
      loginPage.clickInternalContinueWithEmail()
      dashboardPage.verifyPageLoaded()
    },
    {
      // `validate` runs on every Before hook AFTER session restoration. If it
      // throws (e.g. the cookie expired or the auth backend invalidated us
      // mid-run), Cypress automatically re-runs the setup function. This
      // converts a transient auth failure under parallel load into a silent
      // re-login instead of a hard Before-hook failure that corrupts the
      // cucumber preprocessor state machine.
      validate() {
        dashboardPage.visit()
        cy.url().should('include', '/dashboard')
      }
    }
  )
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

Then('verify that last updated column should not be empty', (connectionId: string) => {
  ehrConnectionPage.verifyLastUpdatedColumnNotEmpty(connectionId)
})

When('I enter organization name {string}', (name: string) => {
  ehrConnectionPage.enterOrganizationName(name)
})

When('I enter duplicate organization name', () => {
  ehrConnectionPage.enterDuplicateOrganizationName()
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

When('I select admin with newly created user', () => {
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

Then('I should see the {string} message', (message: string) => {
  ehrConnectionPage.verifyConnectionMessage(message)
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

Then('verify that status column should not be empty', () => {
  ehrConnectionPage.verifyStatusColumnNotEmpty()
})

Then('verify connection status is displayed with a visual indicator', () => {
  ehrConnectionPage.verifyColorForHealthyStatus()
})

When('I click on orgnization name dropdown', () => {
  ehrConnectionPage.clickOnOrgDropdown()
})

When('I enter organization name in filter textbox', () => {
  ehrConnectionPage.enterOrgNameinFilterTextbox()
})

Then('verify that only {string} should be displayed in list', () => {
  ehrConnectionPage.verifyOrgNameInList()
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

When('I open the edit menu for ehr connection', () => {
  ehrConnectionPage.clickOnEhrConnection()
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

When('I click on X button to close the ehr modal', () => {
  ehrConnectionPage.clickOnTestConnectionXButton()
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

Then('I should see the {string} below the connection error', (statusCode: string) => {
  ehrConnectionPage.verifyStatusCode(statusCode)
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

Then('verify that created organization name should be displayed into the list', () => {
  ehrConnectionPage.verifyCreateEhrInList()
})

Then('verify that domain or IP address field should not be editable', () => {
  ehrConnectionPage.verifyDomainOrIpDisabled()
})

When('I click on the X button in Assign or Create Admins field', () => {
  ehrConnectionPage.clickOnXButtonInAssignOrCreateAdminsField()
})

Then('verify that selected admin email should be removed from the field', (email: string) => {
  ehrConnectionPage.verifyAdminEmailRemoved(email)
})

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

When('I enter newly created admin account', () => {
  ehrConnectionPage.enterEmailAndSelectAdmin()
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

When('I enter the email in the admin field search textbox', (email: string) => {
  ehrConnectionPage.enterEmailInAdminFieldSearchBox()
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

When('I enter the smb filepath', () => {
  ehrConnectionPage.enterSmbFilePath()
})

When('I enter the smb username', () => {
  ehrConnectionPage.enterSmbUsername()
})

When('I enter the smb password', () => {
  ehrConnectionPage.enterSmbPassword()
})

When('I create EHR from API', () => {
  ehrConnectionPage.createEHRFromAPI()
})

When('I search with recently created organization name', () => {
  ehrConnectionPage.searchOrganization()
})

When('I enter {string} in filter textbox', (orgName: string) => {
  ehrConnectionPage.enterOrgNameinFilterTextboxWithoutToken(orgName)
})

When('I click on edit details button from drawer', () => {
  ehrConnectionPage.clickEditButtonFromDrawer()
})

When('I click on save changes button from drawer', () => {
  ehrConnectionPage.clickSaveButtonFromDrawer()
})

When('I click on edit database button from drawer', () => {
  ehrConnectionPage.clickEditDbFromDrawer()
})

When('I click on the Test and save Connection button', () => {
  ehrConnectionPage.clickTestAndSave()
})

When('I search with {string} organization name', (orgName: string) => {
  ehrConnectionPage.searchOrganizationWithName(orgName)
})

When('I click on the try again button', () => {
  ehrConnectionPage.clickTryAgain()
})

When('I click on password lock button', () => {
  ehrConnectionPage.clickLockIcon()
})

When(
  'I click on the Test and save Connection button and see the {string} message',
  (error: string) => {
    ehrConnectionPage.clickTestAndSaveAndVerifyError(error)
  }
)

When('I click on view error details link', () => {
  ehrConnectionPage.clickViewErrorDetails()
})

When('I click on discard changes button', () => {
  ehrConnectionPage.clickOnDiscardChanges()
})

Then(
  'verify that {string} error message should be displayed after connection failed',
  (message: string) => {
    ehrConnectionPage.verifyErrorDesc(message)
  }
)

When('I click on cancel button to close the ehr modal', () => {
  ehrConnectionPage.clickOnCancelDatabaseButton()
})

When('user disable the reload pop up', () => {
  Cypress.on('window:before:load', win => {
    win.onbeforeunload = null
  })
  Cypress.on('window:load', win => {
    win.onbeforeunload = null
  })
})

Then('verify that base url in api connection should be disabled', () => {
  ehrConnectionPage.verifyDisableBaseUrl()
})

Then('verify that organization name should not be editable', () => {
  ehrConnectionPage.verifyDisableOrganizationName()
})

afterEach(() => {
  if (Cypress.spec.name === 'EHRConnectionVerificationUITests.feature') {
    return ehrConnectionPage.deleteEhrFromAPI()
  }
})
