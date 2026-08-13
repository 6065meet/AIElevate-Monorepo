@provision
Feature: Provision UI tests

    Background:
        Given I am on the Dashboard page
        When user click on True pay link
        And user click on contracts link

    @intensive2
    Scenario: Verify that user is able to create the contract
        When I create EHR from API
        And I reload the page
        When user click on contracts link
        And I wait for loading animation should be disappear
        When user click on create contract button
        And user enter "UI automation contract" in contract name textbox
        And user select "11Med Funding" payer from payer dropdown
        And user select recently create ehr from Organization dropdown
        And user select today date in Effective date textbox
        And user select tomorrow date in end date textbox
        And user upload the Standard Charges file
        And user click on create contract button to complete the contract creation
        And user click on go to contract button
        And user click on active contract button
        And user click on confrim and activate new contract

    @intensive2
    Scenario: Verify that user is able to create the Provisions in recently created contract
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on create provision button
        Then verify that cancel button should be displayed in provision drawer
        And verify that url contains "/provisions/new"
        And user enter "UI automation provision" in provision details textbox
        And user select "HMO" from the provision plan dropdown
        And user click on create provision button to finish the provision creation

    @intensive2
    Scenario: Verify that user is able to create the Provisions in recently created contract for provision sorting
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on create provision button
        And user enter "UI automation provision" in provision details textbox
        And user select "HMO" from the provision plan dropdown
        And user click on create provision button to finish the provision creation

    @AI-11318 @intensive2
    Scenario: Verify that user is able to apply filter for Plan
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on clear filter if it is visible
        And user apply the plan "HMO" filter for the provisions
        Then verify that provision plan "HMO" should be displayed into the list

    @AI-11318 @intensive2
    Scenario: Verify that user is able to apply filter for provisions
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on + icon
        When user click on clear filter if it is visible
        And user click on provision filter if it is unchecked
        And user apply the provision "UI automation provision" filter for the provisions
        Then verify that provision "UI automation provision" should be displayed into the list

    @AI-11318 @intensive2
    Scenario: Verify that in plan filter all the plan name should be displayed
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on clear filter if it is visible
        Then verify that below plans should be displayed in provision plan dropdown
            | PPO |
            | HMO |
            | EPO |
            | POS |

    @AI-11319 @intensive2
    Scenario Outline: Verify that user is able to search with "<plan>" name in provisions
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user enter "<plan>" in search textbox of provision
        Then verify that provision plan "HMO" should be displayed into the list

        Examples:
            | plan |
            | HMO  |
            | hmo  |
            | Hmo  |

    @AI-11319 @intensive2
    Scenario Outline: Verify that user is able to search with "<provisions>" name
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user enter "<provisions>" in search textbox of provision
        Then verify that provision "UI automation provision" should be displayed into the list

        Examples:
            | provisions              |
            | UI automation provision |
            | UI automation           |
            | Provision               |

    @AI-11319 @intensive2
    Scenario: Verify that No provisions available error message should be displayed
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user enter "adadasd" in search textbox of provision
        Then verify that "No Provisions Available" error message should be displayed for the provision

    @AI-11558 @intensive2
    Scenario: Verify that Revenue Recovery - New Provision title should be displayed
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on create provision button
        Then verify that "Revenue Recovery - New Provision" page title should be displayed

    @AI-11558 @AI-11564 @intensive2
    Scenario: Verify that Revenue Recovery - Edit Provision title should be displayed along with edit components
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on edit button for provision
        Then verify that "Revenue Recovery - Edit Provision" page title should be displayed
        And verify that url contains "/edit"
        And verify that cancel button should be displayed in provision drawer

    @AI-11564 @intensive2
    Scenario: Verify the components of the edit provisions
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on "edit" contract option from kabob menu
        And verify that url contains "/edit"
        And verify that cancel button should be displayed in provision drawer
        When user enter "Edit UI automation provision" in provision details textbox
        And user click on save changes button from provision drawer
        Then verify that "Provision Updated" toast message is displayed

    @AI-11321 @intensive2
    Scenario: Verify that provisions are sorted in ascending order by default
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        Then verify that provisions are sorted in ascending order
        And verify that plan are sorted in ascending order in provision screen

    @AI-11321 @beta
    Scenario: Verify that plans are sorted in ascending order
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on plan header column to sort in ascending order
        Then verify that plan are sorted in ascending order in provision screen
        And verify that provisions are sorted in ascending order

    @AI-11573 @intensive2
    Scenario: Verify that user is able to cancel the edit provision drawer
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on "edit" contract option from kabob menu
        And user click on cancel button from drawer
        Then verify that drawer should be closed

    @AI-11573 @intensive2
    Scenario: Verify Edit Provision drawer handles failure gracefully
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on "edit" contract option from kabob menu
        And user enter "Edit edit UI automation provision" in provision details textbox
        And user click on cancel button from drawer
        Then verify that "Leave Provision Edit?" pop up should be displayed
        And verify that "You'll lose all unsaved progress if you leave. Are you sure you want to continue?" dialog message should be displayed
        When I click on back button from leave anyway popup
        Then verify that drawer should be opened
        When user click on cancel button from drawer
        And I click on leave anyway button
        Then verify that drawer should be closed

    @AI-11595 @intensive2
    Scenario: Verify that user is able to delete the provision from kabob menu
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on Provisions tab from main Contract screen
        And user click on create provision button
        And user enter "UI automation provision" in provision details textbox
        And user select "HMO" from the provision plan dropdown
        And user click on create provision button to finish the provision creation
        And user click on "delete" contract option from kabob menu
        Then verify that delete confirmation dialog should be displayed
        And verify that "This is a permanent action. Once deleted, the Provision will be removed from your system and cannot be recovered." dialog confirmation sub message should be displayed
        When user click on cancel button from delete contract pop up
        And user click on "delete" contract option from kabob menu
        And verify that delete confirmation dialog should be displayed
        And user click on delete contract button from pop up
        Then verify that "Provision Deleted" toast message is displayed

    @AI-11595 @intensive2
    Scenario: Vrify that user is able to delete the provision from edit drawer
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on Provisions tab from main Contract screen
        And user click on create provision button
        And user enter "UI automation provision" in provision details textbox
        And user select "HMO" from the provision plan dropdown
        And user click on create provision button to finish the provision creation
        And user click on "edit" contract option from kabob menu
        And user click on delete option from drawer kabob menu
        And verify that delete confirmation dialog should be displayed
        And user click on cancel button from delete contract pop up
        And user click on delete option from drawer kabob menu
        And user click on delete contract button from pop up
        Then verify that "Provision Deleted" toast message is displayed

    @AI-11600 @intensive2
    Scenario: Verify that provision creation failed if request is blocked
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on create provision button
        And user enter "UI automation provision" in provision details textbox
        And user select "HMO" from the provision plan dropdown
        And user click on create provision button with request block
        Then verify that "Failed to Create Provision" toast message is displayed
        When user click on cancel button from drawer
        And I click on leave anyway button

    @AI-11600 @intensive2
    Scenario: Verify that provision edit failed if request is blocked
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on create provision button
        And user enter "UI automation provision" in provision details textbox
        And user select "HMO" from the provision plan dropdown
        And user click on create provision button to finish the provision creation
        And user click on "edit" contract option from kabob menu
        And user enter space "  " in provision details textbox
        And user click on create provision button to finish the provision creation
        Then verify that "Provision is required" provision error message should be displayed
        And user enter "Edit edit UI automation provision" in provision details textbox
        And user click on save changes button after blocking netwrok request
        Then verify that "Failed to Update Provision" toast message is displayed
        When user click on cancel button from drawer
        And I click on leave anyway button

    @AI-11600 @intensive2
    Scenario: Verify that provision delete failed if request is blocked
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on "delete" contract option from kabob menu
        And user click on delete provision button from pop up and block the request
        Then verify that "Deletion Failed" error message dsplayed while contract deletation failed

    @AI-11610 @intensive2
    Scenario: verify error message while giving space as an input in provision creation
        When user search with recently created contract name in contract screen
        And user click on contract name
        And user click on Provisions tab from main Contract screen
        And user click on create provision button
        And user enter space "  " in provision details textbox
        And user click on create provision button to finish the provision creation
        Then verify that "Provision is required" provision error message should be displayed
        When user click on cancel button from drawer
        And I click on leave anyway button