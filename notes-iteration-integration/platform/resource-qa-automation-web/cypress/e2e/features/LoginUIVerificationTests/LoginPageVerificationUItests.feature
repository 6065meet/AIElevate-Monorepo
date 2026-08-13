Feature: Login Page Verification

  @AI-1563 @stable
  Scenario: AI-1563 : As a tester, verify login card
    Given I open the login page
    Then they should see the following:
      | Logo                            |
      | Product name - Revenue Recovery |
      | Copy rights                     |

  @stable
  Scenario: Verify if login section is visible
    Given I open the login page
    Then I should see the login section

  @AI-1563 @stable
  Scenario: Verify Microsoft login button is visible
    Given I open the login page
    Then I should see the Microsoft login button

  @AI-1563 @stable
  Scenario: Verify Continue with Email button is visible
    Given I open the login page
    Then I should see the Continue with Email button

  @AI-1565 @stable
  Scenario: Verify Get Support button is visible
    Given I open the login page
    Then I should see the Get Support button

  @stable
  Scenario: Verify Email input is shown after clicking Continue with Email
    Given I open the login page
    When I click the Continue with Email button
    Then I should see the Email input field

  @stable
  Scenario: AI-1566 : As a tester, I want to login using Microsoft account
    Given I open the login page
    When I click the Microsoft login button
    And I login with Microsoft Entra ID
    Then the Dashboard page should load successfully

  @AI-1565 @stable
  Scenario: verify that visit ailevate link page should be opend
    Given I open the login page
    When I click on visit Ailevate link
    Then verify that Ailevate link should be displayed

  @AI-1565 @stable
  Scenario: verify that ailevate header logo should be displayed
    Given I open the login page
    When I click on visit Ailevate link
    Then verify that Ailevate page header logo should be opened