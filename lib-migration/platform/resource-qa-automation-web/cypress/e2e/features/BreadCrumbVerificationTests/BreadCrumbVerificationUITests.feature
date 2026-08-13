@breadcrumb
Feature: Breadcrumb UI Verification Tests

  Background:
    Given I am on the Dashboard page

  Scenario: Verify breadcrumb is visible on Dashboard page
    Then the breadcrumb should be visible

  # TODO FIX THIS TEST - Flaky 
  Scenario: Verify breadcrumb is sticky on Dashboard page after scrolling
    Then the breadcrumb should remain sticky after I scroll to bottom

  # Scenario: Verify tooltip is shown on breadcrumb ellipses hover
  #   When I click on the Configuration button
  #   And I click on the Magic Link option
  #   And I minimize the screen
  #   And I hover over the breadcrumb ellipses
  #   Then the tooltip message should be shown

  # Scenario: Verify breadcrumb is truncated for longer width
  #   When I click on the Configuration button
  #   And I click on the Magic Link option
  #   And I minimize the screen
  #   Then the breadcrumb should be truncated

  # Scenario: Verify truncated page names appear on breadcrumb ellipses click
  #   When I click on the Configuration button
  #   And I click on the Magic Link option
  #   And I minimize the screen
  #   And I click on the breadcrumb ellipses
  #   Then the truncated page names should be shown
