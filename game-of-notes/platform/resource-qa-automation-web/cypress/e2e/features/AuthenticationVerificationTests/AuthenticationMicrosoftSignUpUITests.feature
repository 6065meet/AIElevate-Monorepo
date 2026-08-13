@authenticationmicrosoftsignup
Feature: Authentication Microsoft Sign up UI Verification

  @AI-1805 @stable
  Scenario: Verify that when Sign up & Activate new account toggle has been disabled, Sign-up via Microsoft is currently disabled error message should be displayed
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on Microsoft link from authentication section after search
    Then verify that Sign up toggle button should be off
    When verify that activate new account toggle should be off
    When verify that in accounts tab user "automationsignup_test@ailevatetest.onmicrosoft.com" should not be present
    And I click on profile icon
    And I click on logout option
    And I logged in into the system
    Then verify that "Sign-up via Microsoft is currently disabled. Please contact your administrator for assistance." error message should be displayed on login page
    And verify that url contains "login?error=microsoft_signup_disabled"

  @AI-1805 @stable
  Scenario: Verify that when Sign up toggle has been disabled, then existing user can be logged into the system
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on Microsoft link from authentication section after search
    Then verify that Sign up toggle button should be off
    When I click on profile icon
    And I click on logout option
    When I logged in with existing account
    Then I should see the Accounts section link

  @AI-1794 @beta
  Scenario: Verify that when Sign up & Activate new account toggle has been enabled, this allows a new user to be created through Microsoft (Entra ID)
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on Microsoft link from authentication section after search
    Then verify that Sign up toggle button should be on
    When verify that activate new account toggle should be on
    And verify that in accounts tab user "automationsignup_test@ailevatetest.onmicrosoft.com" should not be present
    And I click on profile icon
    And I click on logout option
    And I logged in into the system
    Then verify that continue with Microsoft button should not be displayed

  @AI-8735 @beta
  Scenario: No access role user could not be able to login into the system
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on the Accounts section link
    And I apply the email filter with email "automation_user2@ailevatetest.onmicrosoft.com"
    And I open the Edit modal for row 0
    And I select the "No Access" role from dropdown
    And I click on save button from edit user modal
    When I click on profile icon
    And I click on logout option
    And I enter the no access email address
    Then verify that "You don't have access to this system or your account has not been assigned a valid role. Please try again or contact support." error message should be displayed on login page
    And verify that url contains "login?error=access_denied"

  @AI-8816 @stable
  Scenario: Verify that No Access role user can not access the application using "<deepLink>" deep link
    Given I visit the login page
    And I enter the no access email address in textbox
    And I enter the deep link "<deepLink>"
    Then I should see the Microsoft login button

    Examples:
      | deepLink                           |
      | /config/magiclink                  |
      | /claim-flow                        |
      | /claim-flow/2073309/recommendation |
      | /dashboard                         |
      | /config/accounts                   |
      | /config/roles                      |

  @AI-8820 @beta
  Scenario: Verify if default role is changed to higher role than No Access then users can access application
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    When I click on Microsoft link from authentication section
    And I click on "Contributor" role option from default role
    And I click on save button
    When I click on profile icon
    And I click on logout option
    And I logged in into the system
    Then verify that "Revenue Recovery - Microsoft (Entra ID)" page title should be displayed

  @AI-10322 @stable
  Scenario: Verify that disabled user could not be able to login into the system
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on Microsoft link from authentication section
    And verify that activate new account toggle should be on
    And I click on the Accounts section link
    When I apply the email filter with email "automationadmin@ailevatetest.onmicrosoft.com"
    And I open the Edit modal for row 0
    And I select the "Disabled" status from dropdown
    And I click on save button from edit user modal
    When I click on profile icon
    And I click on logout option
    And I logged into the system with disabled status account
    Then verify that "Your account is not yet activated. Please reach out to your administrator for assistance." error message should be displayed on login page
    And verify that url contains "login?error=account_activation_disabled"

  @AI-10322 @beta
  Scenario: Verify that existing disabled users cannot log into the application when activate new account toggle is enabled in Microsoft
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on Microsoft link from authentication section
    And verify that activate new account toggle should be off
    And I click on the Accounts section link
    When I apply the email filter with email "automationadmin@ailevatetest.onmicrosoft.com"
    And I open the Edit modal for row 0
    And I select the "Disabled" status from dropdown
    And I click on save button from edit user modal
    When I click on profile icon
    And I click on logout option
    And I logged into the system with disabled status account
    Then verify that "Your account is not yet activated. Please reach out to your administrator for assistance." error message should be displayed on login page
    And verify that url contains "login?error=account_activation_disabled"

  @AI-10318 @beta
  Scenario: Verify that logged in user will be log out after change the status to disabled
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on the Accounts section link
    When I apply the email filter with email "automationadmin@ailevatetest.onmicrosoft.com"
    And I open the Edit modal for row 0
    And I select the "Enabled" status from dropdown
    And I click on save button from edit user modal
    When I click on profile icon
    And I click on logout option
    And I logged into the system with enabled status account
    Then I should see the Accounts section link
    When I click on the Config link in the left panel
    And I click on the Accounts section link
    And I apply the email filter with email "automationadmin@ailevatetest.onmicrosoft.com"
    And I open the Edit modal for row 0
    And I select the "Disabled" status from dropdown
    And I click on save button from edit user modal to save the disabled status email "automationadmin@ailevatetest.onmicrosoft.com"
    Then I should see the Microsoft login button after changing the status

  @AI-10320 @beta
  Scenario: Verify that if activate new account disabled in Magic Link and enabled in Microsoft then Microsoft user is able to logged into the system
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on Microsoft link from authentication section after search
    Then verify that Sign up toggle button should be on
    When verify that activate new account toggle should be on
    And I click on Magic link from authentication section
    And verify that magic link activate new account toggle should be off
    And verify that in accounts tab user "automationsignup_test@ailevatetest.onmicrosoft.com" should not be present
    And I click on profile icon
    And I click on logout option
    And I logged in into the system
    Then verify that continue with Microsoft button should not be displayed

  @AI-10316 @beta
  Scenario: Verify that when Sign up toggle is enabled & Activate new account toggle is disabled then user should not be able to login into the system
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on Microsoft link from authentication section after search
    Then verify that Sign up toggle button should be on
    When verify that activate new account toggle should be off
    And verify that in accounts tab user "automationsignup_test@ailevatetest.onmicrosoft.com" should not be present
    And I click on profile icon
    And I click on logout option
    And I logged in into the system
    Then verify that "Your account is not yet activated. Please reach out to your administrator for assistance." error message should be displayed on login page
    And verify that url contains "login?error=account_activation_disabled"

  @AI-10316 @beta
  Scenario: Verify that when Sign up toggle is disabled & Activate new account toggle is enabled then user should not be able to login into the system
    Given I created the session and logged into the system
    And I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on Microsoft link from authentication section after search
    Then verify that Sign up toggle button should be off
    When verify that activate new account toggle should be on
    And verify that in accounts tab user "automationsignup_test@ailevatetest.onmicrosoft.com" should not be present
    And I click on profile icon
    And I click on logout option
    And I logged in into the system
    Then verify that "Sign-up via Microsoft is currently disabled. Please contact your administrator for assistance." error message should be displayed on login page
    And verify that url contains "login?error=microsoft_signup_disabled"