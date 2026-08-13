@emaildigestautomation
Feature: Email Digest Verification UI tests

    Background:
        Given I am on the Dashboard page
        And I click on Email Digest link

    @beta @AI-11574
    Scenario: Verify that No Digest Schedules Available message should be displayed
        Then verify that "No Digest Schedules Available" messsage should be displayed

    @sanity
    Scenario: Verify that user is able to create the new email digest
        When I create EHR from API
        And I reload the page
        When user click on create digest schedule button
        And user enter "UI Automation Email digest" title in email digest textbox
        And user enter in Recipient email
        And user select organization
        And user select "Active" status
        And user select the tomorrow date from date picker
        And user select time
        And user select "Daily" frequency
        And user click on create digest schedule button to create digest
        Then verify that "New Schedule Created" toast notification should be displayed

    @stable
    Scenario: Verify that user is able to search with recently created digest name
        When user create digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        Then verify that search digest name shoud be displayed into the list

    @stable @AI-11559
    Scenario: Verify Header/Title bar on top of the Email Digest Page
        Then verify that "Email Digest" header should be displayed in email digest page
        And verify that show all organization dropdown should be displayed in email digest page
        And verify that "Revenue Recovery - Email Digest" page title should be displayed
        And verify that "Create, edit and manage your automated email digest schedules." sort description should be displayed below the email digest header

    @stable @AI-11560
    Scenario: Verify Total Email Digest Schedulers count text on Email Digest Page
        Then verify that total count should be matched with email digest available in list

    @stable @AI-11561
    Scenario: Verify availability of Create Digest Schedule button with + sign on Email Digest Page
        Then verify that create digest schedule button should be visible

    @stable @AI-11562
    Scenario: Verify the Email Digest Schedulers List table columns
        Then verify that below columns should be displayed
            | Description    |
            | Frequency      |
            | Recipients     |
            | Organizations  |
            | Next Send Date |
            | Status         |

    @stable @AI-11565
    Scenario: Verify that user is able to search with column "<search_term>" in column customization menu
        When user click on column from right side grid
        And user enter "<search_term>" in column customization search
        Then verify that "<expected_search>" should be displayed into the column customization list

        Examples:
            | search_term    | expected_search |
            | Description    | Description     |
            | description    | Description     |
            | desc           | Description     |
            | DESC           | Description     |
            | DeSc           | Description     |
            | Frequency      | Frequency       |
            | Fre            | Frequency       |
            | Recipients     | Recipients      |
            | recipients     | Recipients      |
            | reci           | Recipients      |
            | Organizations  | Organizations   |
            | organizations  | Organizations   |
            | org            | Organizations   |
            | Next Send Date | Next Send Date  |
            | Next           | Next Send Date  |
            | send           | Next Send Date  |
            | date           | Next Send Date  |
            | next send date | Next Send Date  |
            | Status         | Status          |
            | status         | Status          |
            | sta            | Status          |
            | Sta            | Status          |

    @stable @AI-11565
    Scenario: Verify that No columns should be displayed with search with incorrect column name
        When user click on column from right side grid
        And user enter "afsdfsf" in column customization search
        Then verify that No columns should be displayed

    @beta @AI-11571
    Scenario: Verify the options in frequency sorting kabob menu
        When user click on kabob menu of frequency column
        Then verify below sort options should be displayed
            | Sort Ascending       |
            | Sort Descending      |
            | Autosize This Column |
            | Autosize All Columns |
            | Choose Columns       |
            | Reset Columns        |
            | Reset Table          |

    @beta @AI-11571
    Scenario: Verify the options in next send date sorting kabob menu
        When user click on kabob menu of next send date column
        Then verify below sort options should be displayed
            | Sort Descending      |
            | Autosize This Column |
            | Clear Sort           |
            | Autosize All Columns |
            | Choose Columns       |
            | Reset Columns        |
            | Reset Table          |

    @beta @AI-11575
    Scenario: Verify that user should be able to close the menu
        When user click on kabob menu of next send date column
        And user click on empty area to close the pop up
        Then verify that menu bar should be closed

    @stable @AI-11576
    Scenario: Verify dropdown menu for kabob for Schedulers row
        When user create digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        And user click on kabob menu
        Then verify that below actionable options should be displayed
            | View Details           |
            | View Generated Reports |
            | Edit                   |
            | Download Report        |
            | Delete                 |

    @beta @AI-11581
    Scenario: Verify that verify default sorting on Email Digest Schedulers List by next send date
        Then verify that default sorting should be in ascending order for next send date column
        And verify that url contains "email-digest?sort=nextSendDate&sortOrder=asc"

    @beta @AI-11582
    Scenario: Verify that user is able to sort the email digest by descrption in ascending order
        When user click on title header of email digest
        Then verify that email digest are sort in ascending order
        And verify that url contains "email-digest?sort=description&sortOrder=asc"

    @beta @AI-11582
    Scenario: Verify that user is able to sort the email digest by description in descending order
        When user click on title header of email digest
        Then verify that email digest are sort in descending order
        And verify that url contains "email-digest?sort=description&sortOrder=desc"

    @beta @AI-11582
    Scenario: Verify that sort is reset after third time click on it
        When user click on title header of email digest
        And user click on title header of email digest
        Then verify that url should not be contains "email-digest?sort=description&sortOrder=desc"

    @stable @AI-11577
    Scenario: Verify the components of the View Digest Schedule
        When user create digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        And user click on kabob menu
        And user click on view details scheduler digest option
        Then verify that "UI Automation Email digest" title should be displayed into the view digest
        And verify that email should be displayed into the Recipient email
        And verify that organization should be displayed into the view digest
        And verify that status should be selected into the view digest
        And verify that frequency should be selcted into the view digest
        And verify that date should be selected into the view digest
        And verify that preview report button should be displayed
        And verify that delete option should be displayed from kabob menu
        And verify that edit option should be displayed from kabob menu

    @stable @AI-11577
    Scenario: Verify that delete dialog confirmation should be displayed
        When user create digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        And user click on kabob menu
        And user click on view details scheduler digest option
        And user click on delete option from view digest kabob menu
        Then verify that delete confirmation dialog should be displayed

    @stable @AI-11577
    Scenario: Verify that after clicking on edit option digest field is editable
        When user create digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        And user click on kabob menu
        And user click on view details scheduler digest option
        And user click on edit option from view digest kabob menu
        And user enter "Edit UI Automation Email digest" title in email digest textbox
        And user click on X icon to close the digest drawer
        And user click on discard digest changes button

    @beta @AI-11586
    Scenario: Verify that after refresh the page sorting should be stay persist
        When user create digest Scheduler from api
        And I reload the page
        And user click on title header of email digest
        Then verify that email digest are sort in ascending order
        And verify that url contains "email-digest?sort=description&sortOrder=asc"
        When I reload the page
        Then verify that url contains "email-digest?sort=description&sortOrder=asc"

    @beta @AI-11586
    Scenario: Verify that after resetting the column changed user preferences should go away and it should reset to default column settings
        When user create digest Scheduler from api
        And I reload the page
        And user click on title header of email digest
        Then verify that email digest are sort in ascending order
        And verify that url contains "email-digest?sort=description&sortOrder=asc"
        When user click on kabob menu of next send date column
        And user click on "Reset Table" option from kabob menu
        And user click on reset button from the pop up
        Then verify that url contains "email-digest?sort=nextSendDate&sortOrder=asc"

    @stable @AI-11686
    Scenario: Verify that user is able to search with "<search>" created digest name
        When user create digest Scheduler from api
        And I reload the page
        And user enter "<search>" digest name in search textbox
        Then verify that search digest name shoud be displayed into the list

        Examples:
            | search                     |
            | UI Automation Email digest |
            | ui automation email digest |
            | UI AUTOMATION EMAIL DIGEST |

    @stable @AI-11686
    Scenario: Verify that No results found error message should be displayed after search with "<search>" incorrect search search_term
        When user enter "<search>" digest name in search textbox
        Then verify that "No Digest Schedules Available" messsage should be displayed

        Examples:
            | search            |
            | @@@@@             |
            | #####             |
            | $$               |
            | &&&&&             |
            | asdsada           |
            | asdadadad@jahdjak |

    @stable @AI-11687
    Scenario: Verify search does not retain when navigating away or refreshing the page actions
        When user create digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        Then verify that search digest name shoud be displayed into the list
        When I reload the page
        Then verify that empty digest search textbox should be displayed

    @stable @AI-11687
    Scenario: Verify user is able to clear the search text
        When user create digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        Then verify that search digest name shoud be displayed into the list
        When user click on X icon to remove the digest name
        Then verify that empty digest search textbox should be displayed

    @beta @AI-11591
    Scenario: verify correct/relevant data should be displayed for each columns of the table
        When user create digest Scheduler from api
        And I reload the page
        And user enter digest name in search textbox
        Then verify that search digest name shoud be displayed into the list
        And verify that "Daily" frequency should be displayed into the list
        And verfiy that "1" count should be displayed into the recipients list
        And verify that recently created org name should be displayed into the list
        And verify that next send date should not be empty in list
        And verify that "Active" status should be displayed into the list

    # temp comment until fix the issue.
    # @beta @AI-11956
    # Scenario: Verify Date should show '--' for Inactive Schedulers in the Table
    #     When I create EHR from API
    #     And I reload the page
    #     When user click on create digest schedule button
    #     And user enter "UI Automation Email digest" title in email digest textbox
    #     And user enter in Recipient email
    #     And user select organization
    #     And user select "Inactive" status
    #     And user select the tomorrow date from date picker
    #     And user select time
    #     And user select "Daily" frequency
    #     And user click on create digest schedule button to create digest
    #     Then verify that "Your new email digest schedule has been successfully created and is currently inactive. To activate it, update the status in the Edit menu." toast description should be displayed
    #     When user enter digest name that is created from UI in search textbox
    #     Then verify that next send date should have "--" text into the list
    #     And verify that "Inactive" status should be displayed into the list

    @beta @AI-11631
    Scenario: verify Create Digest Schedule Form UI
        When user click on create digest schedule button
        Then verify that digest title "New Digest Schedule" should be displayed
        And verify that digest description "Create a new schedule to send recurring emails summarizing key information from Revenue Recovery." should be displayed
        And verify that description field should be empty by default
        And verify that description placeholder text "Enter description" should be displayed
        And verify that "Your Revenue Digest" email subject line should be displayed by default
        And verify that recipients placeholder text "Enter recipients" should be displayed
        And verify that "0/100 emails" text should be displayed below the recipients textbox
        And verify that organization placeholder text "Select organization(s)" should be displayed
        And verify that status placeholder text "Select status" should be displayed
        And verify that time placeholder text "--:-- AM" should be displayed
        And verify that schedule card should be displayed
        And verify that create digest schedule button should be enabled
        And verify that frequency placeholder text "Select frequency" should be displayed

    @stable @AI-11635
    Scenario: Verify the components of discard changes pop up
        When user click on create digest schedule button
        And user enter "UI Automation Email digest" title in email digest textbox
        And user click on cancel button
        Then verify that "Discard New Digest Schedule?" discard digest pop up title should be displayed
        And verify that "You have unsaved changes. Are you sure you want to discard them?" discard digest pop up description should be displayed
        And user click on discard digest changes button

    @stable @AI-11635
    Scenario: Verify that after clicking on cancel button discard changes pop up should be closed and digest drawer should be opened
        When user click on create digest schedule button
        And user enter "UI Automation Email digest" title in email digest textbox
        And user click on cancel button
        And user click on cancel button from the discard digest pop up
        Then verify that discard pop up should be closed
        Then verify that digest title "New Digest Schedule" should be displayed
        When user click on X icon to close the digest drawer
        And user click on discard digest changes button

    @stable @AI-11635
    Scenario: Verify that digest drawer should be closed after clicking on discard button
        When user click on create digest schedule button
        And user enter "UI Automation Email digest" title in email digest textbox
        And user click on cancel button
        And user click on discard digest changes button
        Then verify that digest drawer should be closed

    @stable @AI-11633
    Scenario: Verify validation of fields on New Digest Schedule Form
        When user click on create digest schedule button
        And user remove the subject line
        And user click on create digest schedule button to create digest
        Then verify the description field validation message "Description is required" should be displayed
        And verify the email subject line validation message "Email Subject Line is required" should be displayed
        And verify the email recipients validation message "Please enter at least one recipient email." should be displayed
        And verify the organization validation message "Organization is required" should be displayed
        And verify the status validation message "Status is required" should be displayed
        And verify the frequency validation message "Frequency is required" should be displayed
        And verify the start on validation message "Start On is required" should be displayed
        And verify the time validation message "Time is required" should be displayed
        When user click on X icon to close the digest drawer
        And user click on discard digest changes button

    @stable @AI-11633
    Scenario: Verify that validation message should be displayed after clicking on preview button without entering the data
        When user click on create digest schedule button
        And user remove the subject line
        And user click on preview report button
        Then verify the description field validation message "Description is required" should be displayed
        And verify the email subject line validation message "Email Subject Line is required" should be displayed
        And verify the email recipients validation message "Please enter at least one recipient email." should be displayed
        And verify the organization validation message "Organization is required" should be displayed
        And verify the status validation message "Status is required" should be displayed
        And verify the frequency validation message "Frequency is required" should be displayed
        And verify the start on validation message "Start On is required" should be displayed
        And verify the time validation message "Time is required" should be displayed
        When user click on X icon to close the digest drawer
        And user click on discard digest changes button

    @stable @AI-11635
    Scenario: Verify that validation message should be appear if user enter space as an input
        When user click on create digest schedule button
        And user remove the subject line
        And user enter " " in email digest description textbox
        And user enter " " in email subject line
        And user enter " " in recipients email textbox
        And user click on create digest schedule button to create digest
        Then verify the description field validation message "Description is required" should be displayed
        And verify the email subject line validation message "Email Subject Line is required" should be displayed
        And verify the email recipients validation message "Please enter at least one recipient email." should be displayed
        When user click on X icon to close the digest drawer
        And user click on discard digest changes button

    @stable @AI-11634
    Scenario: Verify that user can edit the email subject Line
        When user click on create digest schedule button
        And user remove the subject line
        And user enter "Edited Subject Line" in email subject line
        Then verify that "Edited Subject Line" email subject line should be displayed by default
        When user click on X icon to close the digest drawer
        And user click on discard digest changes button
