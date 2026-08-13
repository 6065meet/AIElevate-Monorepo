Feature: Login Via Email Verification

  Background:
    Given I am on the Login page of Revenue Recovery application
    When I click on Continue with Email button from login page

  @stable
  Scenario: Verify that I see instruction to enter email
    Then I should see "Enter your email to receive your login link."

  @stable
  Scenario: Verify that user should be redirect to the login page after clicking on go back button
    When I click on Go back button
    Then I should see the Continue with Email button

  @stable
  Scenario: Verify that Continue with Email button should be disabled before email is entered
    Then I should see the Continue with Email button disabled

  @stable
  Scenario: Verify that I see the "Check your Email" header after clicking Continue
    When I enter a valid email
    And I click on Continue with Email button
    Then I should see the "Check your Email" header

  @stable
  Scenario: Verify that I see the email icon after clicking Continue
    When I enter a valid email
    And I click on Continue with Email button
    Then I should see an email icon
    And I should see the text "We've emailed a temporary login link to:"
    And I should see a bold email displayed
    And I should see instruction to click the email link

  @stable
  Scenario: Verify that I see the code input instruction
    When I enter a valid email
    And I click on Continue with Email button
    And I click on Enter code manually instead
    Then I should see the text "Input your code below to login to your account."

  @stable
  Scenario: Verify that I see the code input box
    When I enter a valid email
    And I click on Continue with Email button
    And I click on Enter code manually instead
    Then I should see a code input box

  @stable
  Scenario: Verify that I should see the continue button disabled on code entry screen
    And I enter a valid email
    And I click on Continue with Email button
    And I click on Enter code manually instead
    And I should see the Continue button disabled on the code entry screen

  @stable
  Scenario: Verify that I go back to the login page from email sent screen
    When I enter a valid email
    And I click on Continue with Email button
    And I click on Back to Login button
    Then I should be redirected to the login page

  @stable
  Scenario: Verify that I see an error when entering an invalid email
    When I enter an invalid email
    And I click on Continue with Email button
    Then I should see an error message for invalid email