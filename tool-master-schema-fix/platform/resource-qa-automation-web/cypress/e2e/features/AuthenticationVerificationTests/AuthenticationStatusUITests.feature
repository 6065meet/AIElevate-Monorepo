@authenticationstatus
Feature: Authentication Status UI Verification

  Background:
    Given I am on the Dashboard page
    When I click on the Config link in the left panel
    And user click on Status link from authentication section

  @AI-2345 @stable
  Scenario: Verify that status page should be opened after clicking on status tab
    Then verify that "Status" page should be opened
    Then verify that "Manage authentication methods by enabling or disabling them using the toggle. At least one method must remain enabled at all times." subtitle should be displayed

  @AI-2345 @stable
  Scenario: Verify that user should see Configuration > Authentication > Status path in my breadcrumb
    Then verify that user should see "Configuration > Status" path in my breadcrumb

  @AI-2346 @stable
  Scenario: Verify that Revenue Recovery - Status title should be displayed
    Then verify that "Revenue Recovery - Status" page title should be displayed

  @AI-8914 @stable
  Scenario: Verify that Magic Link option should be displayed
    Then verify that "Magic Link" option should be displayed in status tab for magic link
    And verify that "Email" protocol option should be displayed for "email" card

  @AI-8914 @stable
  Scenario: Verify that Disable Magic Link popup should be displayed with disable and cancel button
    When I click on toggle button to turn on the Email option
    When I click on toggle button to turn off the Email option
    Then verify that "Disable Magic Link?" disable pop up should be displayed
    And "Are you sure you want to disable this authentication method? Users will not be able to sign in using this method until it is re-enabled." message should be displayed in popup
    And Disable button should be displayed to disable the option
    And Cancel button should be displayed to close the popup

  @AI-9814 @stable
  Scenario: Verify that Disable Email pop up should be closed after clicking on cancel button
    When I click on toggle button to turn on the Email option
    And I click on toggle button to turn off the Microsoft option
    And I click on cancel button to close the pop up
    Then verify that pop up should be closed

  @AI-8914 @stable
  Scenario: Verify that Magic Link Disabled toast notification should be displayed
    When I click on toggle button to turn off the Email option
    And I click on disable button
    Then verify that "Magic Link Disabled" toast message is displayed

  @AI-8914 @stable
  Scenario: Verify that Magic Link option should not be displayed after turning off the Email toggle
    Then verify that Magic link option should not be displayed

  @AI-8914 @stable
  Scenario: Verify that continue with email option should not be visible after turning off the Email toggle
    When I click on toggle button to turn off the Email option and disable button
    And I click on profile icon
    And I click on logout option
    Then verify that Continue with email option should not be visible

  @AI-9814 @stable
  Scenario: Verify that Magic Link Enabled toast notification should be displayed
    When I click on toggle button to turn on the Email option
    Then verify that "Magic Link Enabled" toast message is displayed

  @AI-9814 @stable
  Scenario: Verify that continue with email option should be visible after turning on the Email toggle
    When I click on toggle button to turn on the Email option
    And I click on profile icon
    And I click on logout option
    Then I should see Continue with email button

  @AI-8575 @stable
  Scenario: Verify that Entra should be displayed
    Then verify that "Entra" should be displayed in status page
    And verify that "OAuth" protocol option should be displayed for "microsoft" card

  @AI-8575 @stable
  Scenario: Verify that Disable Entra popup should be displayed with disable and cancel button
    When I click on toggle button to turn off the Microsoft option
    Then verify that "Disable Entra?" disable pop up should be displayed
    And "Are you sure you want to disable this authentication method? Users will not be able to sign in using this method until it is re-enabled." message should be displayed in popup
    And Disable button should be displayed to disable the option
    And Cancel button should be displayed to close the popup

  @AI-8575 @stable
  Scenario: Verify that Disable Microsoft EntraID pop up should be closed after clicking on cancel button
    When I click on toggle button to turn off the Microsoft option
    And I click on cancel button to close the pop up
    Then verify that pop up should be closed

  @AI-8915 @stable
  Scenario: Verify that 1 login method can be disabled at a time
    When I click on toggle button to turn off the Email option
    And I click on disable button
    And I click on toggle button to turn off the Microsoft option
    Then verify that "Cannot Disable" toast message is displayed
    And verify that "At least one authentication method must remain enabled." toast description should be displayed
    When I click on toggle button to turn on the Email option

  @AI-10494 @stable
  Scenario: Verify that Microsoft option should not be clickable
    When I click on "Microsoft" card from status page
    Then verify that Microsoft page should not be opened

  @AI-10494 @stable
  Scenario: Verify that Magic Link option should not be clickable
    When I click on "Email" card from status page
    Then verify that Magic Link page should not be opened