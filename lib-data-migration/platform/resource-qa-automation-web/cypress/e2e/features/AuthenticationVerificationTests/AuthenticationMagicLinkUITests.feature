@authenticationmagiclink
Feature: Authentication Microsoft UI Verification

  Background:
    Given I am on the Dashboard page
    When I click on the Config link in the left panel

  @beta @AI-8020
  Scenario: Verify that Revenue Recovery - Magic Link title should be displayed
    When I click on Magic link from authentication section
    Then verify that "Revenue Recovery - Magic Link" page title should be displayed