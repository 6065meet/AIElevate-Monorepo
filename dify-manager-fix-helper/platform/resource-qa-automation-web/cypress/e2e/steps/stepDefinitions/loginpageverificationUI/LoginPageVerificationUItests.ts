import { Given, When, Then } from '@badeball/cypress-cucumber-preprocessor';
import LoginPage from '../../../pages/loginpage';
import { DataTable } from '@badeball/cypress-cucumber-preprocessor';

const loginPage = new LoginPage();

Given("I open the login page", () => {
  loginPage.visit();
});

Then("I should see the login section", () => {
  loginPage.verifyLoginSectionVisible();
});

Then("I should see the Microsoft login button", () => {
  loginPage.verifyMicrosoftLoginButtonVisible();
});

Then("I should see the Continue with Email button", () => {
  loginPage.verifyContinueWithEmailButtonVisible();
});

Then("I should see the Get Support button", () => {
  loginPage.verifyGetSupportButtonVisible();
});

Then("I should see the View Documentation button", () => {
  loginPage.verifyViewDocumentationButtonVisible();
});

Then("I should see the Visit Ailevate button", () => {
  loginPage.verifyVisitAilevateButtonVisible();
});

When("I click the Continue with Email button", () => {
  loginPage.clickContinueWithEmail();
});

Then("I should see the Email input field", () => {
  loginPage.verifyEmailInputVisible();
});

Then("the user should see a pleasant background color as shown in Figma", () => {
  loginPage.verifyLoginBackgroundColor();
});

Then("they should see the following:", (dataTable: DataTable) => {
  dataTable.raw().forEach(([element]) => {
    switch (element) {
      case 'Logo':
        loginPage.verifyLogoVisible();
        break;
      case 'Product name - Revenue Recovery':
        loginPage.verifyProductNameVisible();
        break;
      default:
        throw new Error(`Unknown UI element: ${element}`);
    }
  });
});

When('I click the Microsoft login button', () => {
  loginPage.clickMicrosoftLoginButton();
});

Then('I login with Microsoft Entra ID', () => {
  loginPage.loginWithMicrosoftEntraID();
});

When('I click on visit Ailevate link', ()=> {
  loginPage.clickOnAilevateLink();
});

Then('verify that Ailevate link should be displayed', ()=> {
  loginPage.verifyAilevatePageUrl();
});

Then('verify that Ailevate page header logo should be opened', ()=> {
  loginPage.verifyAilevatePage();
});

When('I click on profile icon', ()=> {
    loginPage.clickOnProfileIcon();
});

When('I click on logout option', ()=> {
    loginPage.clickOnLogoutOption();
});

When('I logged in into the system', ()=> {
    loginPage.clickMicrosoftLoginButton();
    loginPage.loginWithDisableSignupMicrosoftEntraID();
});

Then('verify that {string} error message should be displayed on login page', (errorMessage: string)=> {
    loginPage.verifyErrorMessage(errorMessage);
});
