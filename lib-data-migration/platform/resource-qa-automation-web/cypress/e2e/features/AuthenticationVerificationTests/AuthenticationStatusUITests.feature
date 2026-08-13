@authenticationstatus
Feature: Authentication Status UI Verification

  Background:
    Given I am on the Dashboard page
    When I click on the Config link in the left panel

  @AI-2345
  Scenario: Verify that status page should be opened after clicking on status tab
    When user click on Status link from authentication section
    Then verify that "Status" page should be opened

  @AI-2345
  Scenario: Verify that user should see Configuration > Authentication > Status path in my breadcrumb
    When user click on Status link from authentication section
    Then verify that user should see "Configuration > Status" path in my breadcrumb

  @AI-2345
  Scenario: Verify the sub title on status page
    When user click on Status link from authentication section
    Then verify that "Manage authentication methods by enabling or disabling them using the toggle. At least one method must remain enabled at all times." subtitle should be displayed

  @AI-2346
  Scenario: Verify that Revenue Recovery - Status title should be displayed
    When user click on Status link from authentication section
    Then verify that "Revenue Recovery - Status" page title should be displayed