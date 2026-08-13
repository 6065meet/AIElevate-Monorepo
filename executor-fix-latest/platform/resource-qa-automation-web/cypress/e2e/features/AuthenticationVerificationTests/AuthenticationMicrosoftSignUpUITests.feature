# @authenticationmicrosoftsignup
# Feature: Authentication Microsoft Sign up UI Verification

#   Background:
#     Given I created the session and logged into the system
#     And I am on the Dashboard page
#     When I click on the Config link in the left panel
#     And I click on Microsoft link from authentication section after search


#   @AI-1805 @beta
#   Scenario: Verify that when Sign up toggle has been disabled, Sign-up via Microsoft is currently disabled error message should be displayed
#     Then verify that Sign up toggle button should be off
#     When verify that in accounts tab user "AutomationSignup_test@ailevatetest.onmicrosoft.com" should not be present
#     And I click on profile icon
#     And I click on logout option
#     And I logged in into the system
#     Then verify that "Sign-up via Microsoft is currently disabled. Please contact your administrator for assistance." error message should be displayed on login page
#     And verify that url contains "login?error=microsoft_signup_disabled"

#   @AI-1805 @beta
#   Scenario: Verify that when Sign up toggle has been disabled, then existing user can be logged into the system
#     Then verify that Sign up toggle button should be off
#     When I click on profile icon
#     And I click on logout option
#     When I logged in with existing account
#     Then I should see the Accounts section link

#   @AI-1794 @beta
#   Scenario: Verify that when Sign up toggle has been enabled, this allows a new user to be created through Microsoft (Entra ID)
#     Then verify that Sign up toggle button should be on
#     And verify that in accounts tab user "AutomationSignup_test@ailevatetest.onmicrosoft.com" should not be present
#     And I click on profile icon
#     And I click on logout option
#     And I logged in into the system
#     Then I should see the Accounts section link