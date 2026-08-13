 Feature: Login Via Email Verification

  Background:
    Given I am on the Login page of Revenue Recovery application

  # --------- Login Screen Verification ---------
  Scenario: I want to login using my email through Magic link
    When I see authentication methods available
    Then I should see "Continue with email" method

  Scenario: I see the Ailevate brand logo
    Then I should see the Ailevate brand logo

  Scenario: I see the title "Revenue Recovery"
    Then I should see the title "Revenue Recovery"

  Scenario: I see instruction to enter email
    When I click on "Continue with Email"
    Then I should see "Enter your email to receive your login link."

  Scenario: I see a "Go Back" button
    When I click on "Continue with Email"
    Then I should see a "Go Back" button

  Scenario: Continue with Email button should be disabled before email is entered
    When I click on "Continue with Email"
    Then I should see the "Continue with Email" button disabled

  Scenario: Continue with Email button should be enabled after entering email
    When I click on "Continue with Email"
    And I enter a valid email
    Then I should see the "Continue with Email" button enabled

  # --------- Magic Link Sent Block ---------
  Scenario: I see the "Check your Email" header after clicking Continue
    When I click on "Continue with Email"
    And I enter a valid email
    And I click on "Continue with Email"
    Then I should see the "Check your Email" header

  Scenario: I see the email icon after clicking Continue
    When I click on "Continue with Email"
    And I enter a valid email
    And I click on "Continue with Email"
    Then I should see an email icon

  Scenario: I see the link sent text after clicking Continue
    When I click on "Continue with Email"
    And I enter a valid email
    And I click on "Continue with Email"
    Then I should see the text "We've emailed a temporary login link to:"

  Scenario: I see the bold email displayed after clicking Continue
    When I click on "Continue with Email"
    And I enter a valid email
    And I click on "Continue with Email"
    Then I should see a bold email displayed

  Scenario: I see the click link instruction after clicking Continue
    When I click on "Continue with Email"
    And I enter a valid email
    And I click on "Continue with Email"
    Then I should see instruction to click the email link

  Scenario: I see the "Enter code manually instead" option
    When I click on "Continue with Email"
    And I enter a valid email
    And I click on "Continue with Email"
    Then I should see an option to "Enter code manually instead"

  Scenario: I see the "Back to Login" option after clicking Continue
    When I click on "Continue with Email"
    And I enter a valid email
    And I click on "Continue with Email"
    Then I should see a "Back to Login" option

  # --------- Manual Code Entry Block ---------
  Scenario: I see the "Check your Email" header on code entry screen
    When I click on "Continue with Email"
    And I enter a valid email
    And I click on "Continue with Email"
    And I click on "Enter code manually instead"
    Then I should see the "Check your Email" header

  Scenario: I see the code input instruction
    When I click on "Continue with Email"
    When I enter a valid email
    And I click on "Continue with Email"
    And I click on "Enter code manually instead"
    Then I should see the text "Input your code below to login to your account."

  Scenario: I see the code input box
    When I click on "Continue with Email"
    When I enter a valid email
    And I click on "Continue with Email"
    And I click on "Enter code manually instead"
    Then I should see a code input box

  Scenario: I should see the bold email displayed on code entry screen
    When I click on "Continue with Email"
    And I enter a valid email
    And I click on "Continue with Email"
    And I click on "Enter code manually instead"
    Then I should see a bold email displayed


  Scenario: I see the "Continue" button on code entry screen
    When I click on "Continue with Email"
    When I enter a valid email
    And I click on "Continue with Email"
    And I click on "Enter code manually instead"
    Then I should see the "Continue" button disabled on the code entry screen

  # --------- Back to Login Navigation ---------
  Scenario: I go back to the login page from email sent screen
    When I click on "Continue with Email"
    When I enter a valid email
    And I click on "Continue with Email"
    And I click on "Back to Login"
    Then I should be redirected to the login page

  Scenario: I see an error when entering an invalid email
    When I click on "Continue with Email"
    And I enter an invalid email
    And I click on "Continue with Email"
    Then I should see an error message for invalid email