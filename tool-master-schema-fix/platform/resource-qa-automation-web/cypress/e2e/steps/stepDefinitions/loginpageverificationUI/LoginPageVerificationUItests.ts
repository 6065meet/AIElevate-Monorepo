import { type DataTable, Given, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import LoginPage from '../../../pages/loginpage'
import { staticWait } from '../../../utils/commonhelper'

const loginPage = new LoginPage()

Given('I open the login page', () => {
  loginPage.visit()
})

Then('I should see the login section', () => {
  loginPage.verifyLoginSectionVisible()
})

Then('I should see the Microsoft login button', () => {
  loginPage.verifyMicrosoftLoginButtonVisible()
})

Then('I should see the Continue with Email button', () => {
  loginPage.verifyContinueWithEmailButtonVisible()
})

Then('I should see the Get Support button', () => {
  loginPage.verifyGetSupportButtonVisible()
})

When('I click the Continue with Email button', () => {
  loginPage.clickContinueWithEmail()
})

Then('I should see the Email input field', () => {
  loginPage.verifyEmailInputVisible()
})

Then('they should see the following:', (dataTable: DataTable) => {
  dataTable.raw().forEach(([element]) => {
    switch (element) {
      case 'Logo':
        loginPage.verifyBrandLogoVisible()
        break
      case 'Product name - Revenue Recovery':
        loginPage.verifyProductNameVisible()
        break
      case 'Copy rights':
        loginPage.verifyCopyRightsVisible()
        break
      default:
        throw new Error(`Unknown UI element: ${element}`)
    }
  })
})

When('I click the Microsoft login button', () => {
  loginPage.clickMicrosoftLoginButton()
})

Then('I login with Microsoft Entra ID', () => {
  loginPage.loginWithMicrosoftEntraID()
})

When('I click on visit Ailevate link', () => {
  loginPage.clickOnAilevateLink()
})

Then('verify that Ailevate link should be displayed', () => {
  loginPage.verifyAilevatePageUrl()
})

Then('verify that Ailevate page header logo should be opened', () => {
  loginPage.verifyAilevatePage()
})

When('I click on profile icon', () => {
  loginPage.clickOnProfileIcon()
})

When('I click on logout option', () => {
  loginPage.clickOnLogoutOption()
})

When('I logged in into the system', () => {
  loginPage.clickMicrosoftLoginButton()
  loginPage.loginWithDisableSignupMicrosoftEntraID()
})

When('I logged into the system with disabled status account', () => {
  loginPage.clickMicrosoftLoginButton()
  loginPage.loginWithDisableStatusMicrosoftEntraID()
})

Then(
  'verify that {string} error message should be displayed on login page',
  (errorMessage: string) => {
    loginPage.verifyErrorMessage(errorMessage)
  }
)

When('I enter the no access email address', () => {
  loginPage.clickMicrosoftLoginButton()
  loginPage.loginWithNoAccessUser()
})

When('I enter the no access email address in textbox', () => {
  loginPage.clickMicrosoftLoginButton()
  loginPage.loginWithNoAccessUserAndNoOtherTile()
})

When(
  'I try to login with the restricted domain user email which has {string} role',
  (role: string) => {
    loginPage.clickContinueWithInternalLogin()
    loginPage.createUserAndEnterUserEmail(`role_${role}`)
    loginPage.clickInternalContinueWithEmail()
  }
)

When('user wait for {float} seconds', (wait: number) => {
  staticWait(wait)
})
