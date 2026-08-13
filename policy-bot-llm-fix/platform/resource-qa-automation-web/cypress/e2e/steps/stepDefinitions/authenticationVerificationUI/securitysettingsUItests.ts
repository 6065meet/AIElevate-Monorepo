import { Before, Then, When } from '@badeball/cypress-cucumber-preprocessor'
import DashboardPage from '../../../pages/dashboardpage'
import LoginPage from '../../../pages/loginpage'
import SecuritySettingsPage from '../../../pages/securitysettingspage'

const loginPage = new LoginPage()
const dashboardPage = new DashboardPage()
const securitySettingsPage = new SecuritySettingsPage()

Before({ tags: '@securitysettings' }, () => {
  cy.session('microsoft-login-session', () => {
    loginPage.visit()
    loginPage.clickMicrosoftLoginButton()
    loginPage.loginWithMicrosoftEntraID()
    dashboardPage.verifyPageLoaded()
  })
})

When('I click on security settings page from authentication section', () => {
  securitySettingsPage.clickOnSecuritySettingsLink()
})

Then(
  'verify that {string} page header should be displayed after clicking on security settings link',
  (header: string) => {
    securitySettingsPage.verifyPageHeader(header)
  }
)

When('I enter the url {string} for security settings page', (url: string) => {
  securitySettingsPage.enterUrl(url)
})

Then('verify that {string} sub header should be visible', (subHeader: string) => {
  securitySettingsPage.verifySubHeader(subHeader)
})

Then('verify that {string} IP section should be visible', (ipHeader: string) => {
  securitySettingsPage.verifyIpAddressHeader(ipHeader)
})

Then('verify that {string} trusted domain section should be visible', (domain: string) => {
  securitySettingsPage.verifyTrustedDomainHeader(domain)
})

When('I turned on the toggle for the IP Allow list', () => {
  securitySettingsPage.clickOnIpAddressToggleOn()
})

Then('verify that {string} placeholder should be displayed', (placeholder: string) => {
  securitySettingsPage.verifyIpAddressPlaceholderText(placeholder)
})

Then('verify that {string} desc placeholder should be displayed', (desc: string) => {
  securitySettingsPage.verifyDescPlaceholderText(desc)
})

Then('verify that disabled trash icon should be displayed in ip allowed list', () => {
  securitySettingsPage.verifyDisableTrashIcon()
})

Then('verify that Add ip address button should be disabled', () => {
  securitySettingsPage.verifyDisableAddIpAddressButton()
})
