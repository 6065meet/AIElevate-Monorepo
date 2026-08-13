@claimsautomationwithapi
Feature: Claims Verification with UI and Middleware API tests

    @beta
    Scenario: Verify that user is able to check the billed amount that is coming from the middleware api
        Then verify that billed amount should be matched with the api billed amount

    @beta
    Scenario: Verify that Allowed amount should be matched with middleware api
        Then verify that allowed amount should be matched with the api allowed amount

    @beta
    Scenario: Verify that patient Id should be matched with the middleware api data
        Then verify that patient Id should be matched with the api patient Id

    @AI-6199 @AI-5898 @beta
    Scenario: Verify Claim recommendations include summaries and detailed descriptions presented in an actionable way
        When I click on Recommendation
        Then verify that Confidence Score should be matched with api data
        And verify that copy and download button should be displayed 
        And verify that A concise summary of the issue should be matched with the api data
        And verify that Any relevant codes or references should be matched with the api data

    @AI-5904 @beta
    Scenario:  Claim data and denial information should be matched with the middleware api data
        Then verify that claim id should be matched with the api data
        And verify that service date should be matched with api data