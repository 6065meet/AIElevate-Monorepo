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

  @AI-3881 @stable
  Scenario: Verify that error message should be displayed when Invalid one-time code is entered
    When I enter a valid email
    And I click on Continue with Email button
    And I click on Enter code manually instead
    And I enter the "654312" code
    Then verify that "Invalid verification code." error code message should be displayed
    And verify that url contains "login?error=email_invalid_code"

  @AI-3519 @stable
  Scenario: Verify that continue button is not active until I enter the first digit of code
    When I enter a valid email
    And I click on Continue with Email button
    And I click on Enter code manually instead
    And I should see the Continue button disabled on the code entry screen
    And I enter the "6" code
    Then verify that continue button should be enabled

  @AI-3470 @stable
  Scenario: Verify that user is able to access the button using the keyboard
    When I enter a valid email
    And I press TAB key
    And I press ENTER key
    Then I should see the text "We've emailed a temporary login link to:"

  @AI-3469 @stable
  Scenario: Verify that after invalid code entered, code textbox should be empty and user is able to reattempt to enter code
    When I enter a valid email
    And I click on Continue with Email button
    And I click on Enter code manually instead
    And I enter the "654312" code
    Then verify that "Invalid verification code." error code message should be displayed
    And verify that code box should be empty
    And I enter the "486124" code

  @AI-3152 @stable
  Scenario: Verify that Link Expired card should be displayed with Back to login button while trying to login with expiry link
    When I enter the url "https://app.test-env.eng.ailevate.com/api/auth/verify-magic-link?token=eyJhbGc"
    Then verify that url contains "/login?error=email_invalid_token"
    And verify that "Link Expired" link expired text should be displayed

  @AI-3152 @stable
  Scenario: Verify that user redirected to the login page after clicking on back to login button from the Link expired card
    When I enter the url "https://app.test-env.eng.ailevate.com/api/auth/verify-magic-link?token=eyJhbGc"
    And I click on Back to Login button from expiry card
    Then I should be redirected to the login page