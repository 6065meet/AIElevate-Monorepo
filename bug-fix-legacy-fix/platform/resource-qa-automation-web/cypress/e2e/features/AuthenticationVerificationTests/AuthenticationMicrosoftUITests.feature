@authenticationmicrosoft
Feature: Authentication Microsoft UI Verification

    Background:
        Given I am on the Dashboard page
        When I click on the Config link in the left panel

    @AI-7104 @stable
    Scenario: verify that Authentication tab should be displayed
        Then verify that authentication tab should be displayed

    @AI-7104 @stable
    Scenario: verify that Authentication menu should be collapsed
        When I click on collapse button
        Then verify that Authentication menu should be collapsed

    @AI-7104 @stable
    Scenario: verify that Authentication menu should be opened
        When I click on open button
        Then verify that Authentication menu should be opened

    @AI-1704 @stable
    Scenario Outline: verify that authentication has microsoft text should be displayed
        Then verify that "Microsoft" option should be displayed inside the authentication menu

    @AI-7104 @stable
    Scenario: verify that Enable Login via Microsoft (Entra ID) should be displayed
        When I click on Microsoft link from authentication section
        Then verify that "Enable Login via Microsoft (Entra ID)" title should be displayed in microsoft page

    @AI-1706 @stable
    Scenario: verify that Microsoft tile content should be displayed
        When I click on Microsoft link from authentication section
        Then verify that "Configure Microsoft authentication to allow users to sign in using their Microsoft account for secure access." content should be displayed

    @AI-1706 @stable
    Scenario: verify that status should be displayed
        When I click on Microsoft link from authentication section
        Then verify that status column should be displayed with "Enabled" status

    @AI-1706 @stable
    Scenario: verify that protocol should be displayed
        When I click on Microsoft link from authentication section
        Then verify that protocol column should be displayed with OAuth status

    @AI-7106 @stable
    Scenario: verify that save button should be displayed
        When I click on Microsoft link from authentication section
        Then verify that save button should be displayed

    @AI-7106 @stable
    Scenario: verify that save button should be disabled if there is no changes
        When I click on Microsoft link from authentication section
        Then verify that save button should be disabled

    @AI-7106 @stable
    Scenario: verify that save button should be enabled after do any changes
        When I click on Microsoft link from authentication section
        And I click on Sign-Up toggle button
        Then verify that save button should be enabled

    @AI-7106 @stable
    Scenario: verify that save button should be disabled after undo changes
        When I click on Microsoft link from authentication section
        And I click on Sign-Up toggle button
        And I click on Sign-Up toggle button
        Then verify that save button should be disabled

    @AI-1710 @stable
    Scenario Outline: Verify that "<card>" card displayed on my MS Entra ID authnetication page
        When I click on Microsoft link from authentication section
        Then verify that "<card>" card should be displayed

        Examples:
            | card                          |
            | General                       |
            | Configure Login via Microsoft |
            | Group-based Role Assignments  |
            | Default Role                  |

    @AI-1712 @stable
    Scenario Outline: verify that "<option>" should be displayed in general card
        When I click on Microsoft link from authentication section
        Then verify that "<option>" should be displayed in general card

        Examples:
            | option     |
            | Sign-Up    |
            | Auto Login |

    @AI-1712 @stable
    Scenario Outline: verify that user has ability to search with the "<search>" tab name
        When user enter "<search>" in search textbox
        Then verify that "<search>" tab should be displayed

        Examples:
            | search            |
            | Status            |
            | Microsoft         |
            | Magic Link        |
            | Accounts          |
            | Roles             |
            | Security Settings |

    @AI-1712 @stable
    Scenario Outline: verify that user has ability to search with the upper letter "<search>" tab name
        When user enter "<search>" in search textbox
        Then verify that "<expected search>" tab should be displayed

        Examples:
            | search            | expected search   |
            | STATUS            | Status            |
            | MICROSOFT         | Microsoft         |
            | MAGIC LINK        | Magic Link        |
            | ACCOUNTS          | Accounts          |
            | ROLES             | Roles             |
            | SECURITY SETTINGS | Security Settings |

    @AI-1712 @stable
    Scenario Outline: verify that user has ability to search with the lower letter "<search>" tab name
        When user enter "<search>" in search textbox
        Then verify that "<expected search>" tab should be displayed

        Examples:
            | search            | expected search   |
            | status            | Status            |
            | microsoft         | Microsoft         |
            | magic link        | Magic Link        |
            | accounts          | Accounts          |
            | roles             | Roles             |
            | security settings | Security Settings |

    @AI-1712 @stable
    Scenario Outline: verify that user has ability to search with the partial text tab name
        When user enter "<search>" in search textbox
        Then verify that "<expected search>" tab should be displayed

        Examples:
            | search   | expected search   |
            | magic    | Magic Link        |
            | security | Security Settings |

    @AI-1712 @stable
    Scenario: Verify that search textbox should be empty after clicking on X icon
        When user enter "magic" in search textbox
        And user click on X icon to clear the search text
        Then verify that search text should be removed from textbox
        And verify that "Microsoft" option should be displayed inside the authentication menu

    @AI-1712 @stable
    Scenario: verify that error message should be displayed if search with incorrect term
        When user enter "adgadha" in search textbox
        Then verify that "No results found" message should be displayed in tab section

    @AI-1750 @stable
    Scenario: Verify the trash icon should be disabled until group or role has been selected
        When I click on Microsoft link from authentication section
        Then verify that Trash icon should be disabled

    @AI-1750 @stable
    Scenario: Verify that trash icon should be enabled after entering the group name
        When I click on Microsoft link from authentication section
        And I enter "Test role group" as a group name
        Then verify that trash icon should be enabled

    @AI-1756 @stable
    Scenario Outline: Verify that trash icon should be enabled after selecting "<group role>" role
        When I click on Microsoft link from authentication section
        And I select "<group role>" from group role dropdown
        Then verify that trash icon should be enabled

        Examples:
            | group role    |
            | Viewer        |
            | Contributor   |
            | Administrator |

    @AI-1750 @stable
    Scenario: Verify that trash icon should be disabled after removing group name
        When I click on Microsoft link from authentication section
        And I enter "Test role group" as a group name
        And I remove the text from group name textbox
        Then verify that Trash icon should be disabled

    @AI-1750 @stable
    Scenario: Verify that add to group role button should be disabled
        When I click on Microsoft link from authentication section
        Then verify that Add group button should be disabled

    @AI-1750 @stable
    Scenario: Verify that add to group role button should be enabled after add the group name and "<group role>"
        When I click on Microsoft link from authentication section
        And I enter "Test role group <group role>" as a group name
        And I select "<group role>" from group role dropdown
        Then verify that Add group button should be enabled

        Examples:
            | group role    |
            | Viewer        |
            | Contributor   |
            | Administrator |

    @AI-1775 @stable
    Scenario: Verify that user is able to create and remove new group role with "<group role>" role
        When I click on Microsoft link from authentication section
        And I enter "Test role group <group role>" as a group name
        And I select "<group role>" from group role dropdown
        And I click on save button
        Then verify that group with name "Test role group <group role>"
        When I click on trash icon to remove the added role
        And I click on remove role button
        And I click on save button
        Then verify that group role has been removed and "Test role group <group role>" should not be displayed

        Examples:
            | group role    |
            | No Access     |
            | Viewer        |
            | Contributor   |
            | Administrator |

    @AI-1775 @stable
    Scenario: Verify that user is able to update and remove group role with "<group role>" role
        When I click on Microsoft link from authentication section
        And I enter "Test role group <group role>" as a group name
        And I select "<group role>" from group role dropdown
        And I click on save button
        Then verify that group with name "Test role group <group role>"
        When I enter "Test edit role group <group role>" as a group name
        And I click on save button
        Then verify that group with name "Test edit role group <group role>"
        When I click on trash icon to remove the added role
        And I click on remove role button
        And I click on save button
        Then verify that group role has been removed and "Test edit role group <group role>" should not be displayed

        Examples:
            | group role    |
            | No Access     |
            | Viewer        |
            | Contributor   |
            | Administrator |

    @AI-1781 @stable
    Scenario: Verify that user is able to save the changes
        When I click on Microsoft link from authentication section
        And I click on Sign-Up toggle button
        And I click on save button
        Then verify that "Successfully Saved" toast message is displayed
        And I click on Sign-Up toggle button
        And I click on save button

    @AI-1783 @stable
    Scenario: Verify that confirmation modal should be displayed
        When I click on Microsoft link from authentication section
        And I click on Sign-Up toggle button
        And I click on the Accounts section link
        Then verify that "Leave without Saving?" pop up should be displayed

    @AI-1783 @stable
    Scenario: Verify that Leave Anyway button should be displayed
        When I click on Microsoft link from authentication section
        And I click on Sign-Up toggle button
        And I click on the Accounts section link
        Then verify that Leave Anyway button should be displayed

    @AI-1783 @stable
    Scenario: Verify that back button should be displayed
        When I click on Microsoft link from authentication section
        And I click on Sign-Up toggle button
        And I click on the Accounts section link
        Then verify that back button should be displayed in Leave anyway dialog

    @AI-1783 @stable
    Scenario: Verify that after clicking on the back button, changes should stay persist
        When I click on Microsoft link from authentication section
        And I enter "Test role group" as a group name
        And I click on the Accounts section link
        And I click on back button from leave anyway popup
        Then verify that group with name "Test role group" should be there

    # Commenting out for now, I need to find the another way for the login handle this.
    # @beta @AI-3902
    # Scenario: Verify that user is able to save after turn on the toggle for auto login
    #   When I click on Microsoft link from authentication section
    #   And I click on auto login toggle button to turn on
    #   And I click on save button
    #   Then verify that "Successfully Saved" toast message is displayed

    # @beta @AI-3902
    # Scenario: Verify that user is able to save after turn off the toggle for auto login
    #   When I click on Microsoft link from authentication section
    #   And I click on auto login toggle button to turn off
    #   And I click on save button
    #   Then verify that "Successfully Saved" toast message is displayed

    @stable
    Scenario: Verify the sub title should be displayed below the configure Login via microsoft header
        When I click on Microsoft link from authentication section
        Then verify that "Permissions are required to enable Microsoft login. Click the button below to grant access and proceed with the configuration." subtitle should be displayed in grant access section

    @stable
    Scenario: Verify that Grant access dialog box opened after clicking on grant access and validate button
        When I click on Microsoft link from authentication section
        And I click on grant access and validate button
        Then verify that "Grant Access and Validate" dialog title should be displayed

    @stable
    Scenario: Verify that validate button should be disabled until checkbox has not been selected
        When I click on Microsoft link from authentication section
        And I click on grant access and validate button
        Then verify that validate button should be disabled

    @stable
    Scenario: Verify that dialog should be closed after clicking on cancel button
        When I click on Microsoft link from authentication section
        And I click on grant access and validate button
        And I click on cancel button from dialog
        Then verify that dialog should be closed

    @AI-3906 @beta
    Scenario: Verify that sign up toggle changes should stay persists after reload the page
        When I click on Microsoft link from authentication section
        And I click on Sign-Up toggle button
        And I click on save button
        Then verify that "Successfully Saved" toast message is displayed
        When I reload the page
        Then verify that toggle should be turned on for sign up
        And verify that Sign up toggle button should be off

    # @beta @AI-3906
    # Scenario:  Verify that auto login toggle changes should stay persists after reload the page
    #   When I click on Microsoft link from authentication section
    #   And I click on auto login toggle button to turn on
    #   And I click on save button
    #   Then verify that "Successfully Saved" toast message is displayed
    #   When I reload the page
    #   Then verify that toggle should be turned on for auto login
    #   And I click on auto login toggle button to turn off

    @AI-1602 @stable
    Scenario: Verify my search bar reset after selecting a page
        When user enter "Microsoft" in search textbox
        And I click on Microsoft link from authentication section after search
        Then verify that my search bar should reset

    @AI-8020 @stable
    Scenario: Verify that Revenue Recovery - Microsoft title should be displayed
        When I click on Microsoft link from authentication section
        Then verify that "Revenue Recovery - Microsoft (Entra ID)" page title should be displayed

    @AI-8675 @stable
    Scenario: Verify that "<Roles>" role should be displayed in role dropdown
        When I click on Microsoft link from authentication section
        Then Verify that "<Roles>" role should be displayed in dropdown

        Examples:
            | Roles         |
            | No Access     |
            | Viewer        |
            | Contributor   |
            | Administrator |

    @AI-8677 @stable
    Scenario: Verify that confirmation modal to remove "<group role>" group should be displayed
        When I click on Microsoft link from authentication section
        And I enter "Test role group <group role>" as a group name
        And I select "<group role>" from group role dropdown
        And I click on save button
        Then verify that group with name "Test role group <group role>"
        When I click on trash icon to remove the added role
        Then verify that "Are you sure you want to remove this group?" remove group modal title should be displayed
        And verify that "Removing this group will permanently delete it from the system. Any associated users or settings may be affected." remove group modal subtitle should be displayed
        And verify that remove role button should be displayed
        And verify that cancel button should be displayed in remove role dialog
        When I click on remove role button
        And I click on save button

        Examples:
            | group role    |
            | No Access     |
            | Viewer        |
            | Contributor   |
            | Administrator |

    @AI-8684 @stable
    Scenario: Verify contents of Default Role card and "<role>" role option
        When I click on Microsoft link from authentication section
        Then verify that "This default role applies to users who aren't in any admin-defined groups." description should be displayed for default role
        And Verify that "<role>" role option should be displayed in default role dropdown

        Examples:
            | role        |
            | No Access   |
            | Viewer      |
            | Contributor |
            | Admin       |

    @AI-8819 @stable
    Scenario: Verify default role does not affect logged in Users
        When I click on Microsoft link from authentication section
        And I click on "No Access" role option from default role
        And I click on save button
        Then verify that user should not be logged out of the application

    @AI-10331 @stable
    Scenario: Verify the components of the Activate new account toggle
        When I click on Microsoft link from authentication section
        Then verify that microsoft new account header "Activate New Account" should be displayed
        And verify that microsoft new account desc "When enabled, new accounts will be automatically activated from the Trusted Domains list. If disabled, the Administrator will have to manually activate new users under User Management." should be displayed
        And microsoft activate new account toggle should be displayed

    @AI-10331 @stable
    Scenario: Verify that Security Settings page opened after clicking on trusted domain
        When I click on Microsoft link from authentication section
        When I click on trusted domain link
        Then verify that "Security Settings" page header should be displayed after clicking on security settings link

    @AI-10331 @stable
    Scenario: Verify that Accounts page opened after clicking on trusted domain
        When I click on Microsoft link from authentication section
        When I click on User Management link
        Then I should see the Accounts title