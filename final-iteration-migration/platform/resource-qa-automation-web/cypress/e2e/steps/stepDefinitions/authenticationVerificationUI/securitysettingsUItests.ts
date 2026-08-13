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

When('I turned on the toggle for the trusted domain list', () => {
  securitySettingsPage.clickOnDomainToggleOn()
})

When('I enter the {string} in domain name textbox', (domainName: string) => {
  securitySettingsPage.enterDomainName(domainName)
})

Then('verify that invalid domain error {string} should be displayed', (errorMessage: string) => {
  securitySettingsPage.verifyInvalidDomainError(errorMessage)
})

Then('verify that invalid domain error should not be displayed', () => {
  securitySettingsPage.verifyInvalidDomainErrorNotDisplay()
})

When('I enter the {string} in ip address textbox', (ipAddress: string) => {
  securitySettingsPage.enterIpAddress(ipAddress)
})

Then(
  'verify that invalid ip address error {string} should be displayed',
  (errorMessage: string) => {
    securitySettingsPage.verifyInvalidIpError(errorMessage)
  }
)

Then('verify that invalid ip address error should not be displayed', () => {
  securitySettingsPage.verifyInvalidIpErrorNotDisplay()
})

Then('I enter the {string} in ip address desc textbox', (desc: string) => {
  securitySettingsPage.enterDesc(desc)
})

Then('verify that {string} should be displayed in domain name textbox', (text: string) => {
  securitySettingsPage.verifyDomainNameText(text)
})

When('I turned off the toggle for the trusted domain list', () => {
  securitySettingsPage.clickOnDomainToggleOff()
})

When('I click on trash icon to remove domain name', () => {
  securitySettingsPage.clickOnDomainTrashIcon()
})

When('I enter the {string} in domain desc textbox', (desc: string) => {
  securitySettingsPage.enterDescInDomain(desc)
})

When('I enter the {string} in ip address description textbox', (desc: string) => {
  securitySettingsPage.enterIpAddressDesc(desc)
})

Then(
  'verify that {string} domain description error should be displayed',
  (errorMessage: string) => {
    securitySettingsPage.verifyDomainDescError(errorMessage)
  }
)

Then(
  'verify that {string} ip address description error should be displayed',
  (errorMessage: string) => {
    securitySettingsPage.verifyIPDescError(errorMessage)
  }
)

Then('verify that ip address trash Icon should be enabled', () => {
  securitySettingsPage.verifyEnableTrashIcon()
})

Then('verify that domain trash Icon should be enabled', () => {
  securitySettingsPage.verifyEnableDomainTrashIcon()
})

Then('verify that Ip list toggle should be enabled', () => {
  securitySettingsPage.verifyEnableToggleIpAddress()
})

Then('verify that Ip list toggle should be disabled', () => {
  securitySettingsPage.verifyDisableToggleIpAddress()
})
