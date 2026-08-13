@authenticationmagiclink
Feature: Authentication Magic Link UI Verification

  Background:
    Given I am on the Dashboard page
    When I click on the Config link in the left panel
    And I click on Magic link from authentication section

  @AI-1705 @stable
  Scenario: Verify that Revenue Recovery - Magic Link title should be displayed
    Then verify that "Revenue Recovery - Magic Link" page title should be displayed

  @AI-2865 @stable
  Scenario: Verify that changes should stay persist even after refershing the page
    When I click on "Viewer" role from default role dropdown
    And I click on save button
    And I reload the page
    Then verify that I should see the "Viewer" role as selected in default magic role dropdown

  @AI-6979 @stable
  Scenario: Verify that user is able to select the "<role>" role from default role dropdown
    When I click on "<role>" role from default role dropdown
    Then verify that I should see the "<selectedRole>" role as selected in default magic role dropdown

    Examples:
      | role        | selectedRole  |
      | Viewer      | Viewer        |
      | Contributor | Contributor   |
      | No Access   | No Access     |
      | Admin       | Administrator |

  @AI-6978 @stable
  Scenario: verify that Default Role for Magic Link Registration card in Magic link settings page
    Then I see "Default Role for Magic Link Registration" card
    And I should see text "Select the role that will automatically be assigned to new users who register with Magic Link"

  @AI-6977 @stable
  Scenario: Verify that error message should be displayed if email field is empty
    When I remove the content from email subject field
    And I click on save button
    Then verify that "Email subject required." error message should be displayed after clearing the email subject textbox

  @AI-6977 @stable
  Scenario: Verify that error message should be displayed after clicking on X icon and save changes
    When I click on X to remove the subject from email subject field
    And I click on save button
    Then verify that "Email subject required." error message should be displayed after clearing the email subject textbox

  @AI-2859 @stable
  Scenario: Verify that my Email Subject card is displayed with default values
    Then I see "Email Subject" email subject card
    And I should see text "Set the subject for the email sent to users for Magic Link authentication." below the Email subject header
    And input field with default value "Login to Ailevate Revenue Recovery"

  @AI-6976 @stable
  Scenario: Verify that user is able to change the email subject
    When I enter the "Login to Ailevate Revenue Recovery" in email subject field
    And I click on save button
    Then input field with default value "Login to Ailevate Revenue Recovery"

  @AI-6974 @stable
  Scenario: Verify that I can configure the expiration time using slider
    When I drag the slider
    Then verify that "3 hours" expire time should be displayed into the textbox

  @AI-6973 @stable
  Scenario: Verify the magic link expiry card with default values
    Then I see "Magic Link Expiry Time" expiry card
    And I should see text "Set how long your magic link will remain valid." as expiry card description
    And verify that "5 mins" expire time should be displayed into the textbox
    And verify that slider minimum mark is 5 mins
    And verify that slider maximum mark is 24 hours

  @AI-2853 @stable
  Scenario: Verify components on Magic Link page
    Then verify that "Magic Link" page header title should be displayed
    And verify that "Allow users to sign in using a magic link for secure and password-less access." header description should be displayed
    And verify that magic link status column should be displayed with "Enabled" status
    And verify that protocol column should be displayed with Ailevate status
    And verify that user should see "Configuration > Magic Link" path in my breadcrumb
    And verify that save button should be displayed

  @AI-1707 @stable
  Scenario: Verify that save button should be disabled by default
    Then verify that save button should be disabled

  @AI-1707 @stable
  Scenario: verify that save button should be enabled after do any changes
    When I remove the content from email subject field
    Then verify that save button should be enabled

  @AI-10331 @stable
  Scenario: Verify the components of the Activate new account toggle
    Then verify that new account header "Activate New Account" should be displayed
    And verify that new account desc "When enabled, new accounts will be automatically activated from the Trusted Domains list. If disabled, the Administrator will have to manually activate new users under User Management." should be displayed
    And Activate new Account toggle should be displayed

  @AI-10331 @stable
  Scenario: Verify that Security Settings page opened after clicking on trusted domain
    When I click on trusted domain link
    Then verify that "Security Settings" page header should be displayed after clicking on security settings link

  @AI-10331 @stable
  Scenario: Verify that Accounts page opened after clicking on trusted domain
    When I click on User Management link
    Then I should see the Accounts title