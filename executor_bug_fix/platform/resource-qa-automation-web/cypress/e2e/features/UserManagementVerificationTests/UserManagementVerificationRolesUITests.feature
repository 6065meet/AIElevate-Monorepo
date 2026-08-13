# @usermanagementrole
# Feature: UserManagement roles Verification

#   Background:
#     Given I am on the Dashboard page
#     When I click on the Config link in the left panel
#     And I click on roles section link

#   @AI-4382 
#   Scenario: verify the Roles page should be displayed
#     Then verify that "Roles" page should be displayed

#   @AI-4382 
#   Scenario: verify that list of roles should be displayed with description
#     Then verify that following roles should be displayed:
#       | Roles         | Description                                                                                                   |
#       | Administrator | Full access to all features, including user management, settings, and permissions. Can assign roles to users. |
#       | Contributor   | Can create, edit, and manage content but cannot modify user roles or application settings.                    |
#       | Viewer        | Read-only access to content. Can view projects but cannot make changes.                                       |

#   @AI-4383 
#   Scenario: verify that each role shows the number of assigned users
#     Then verify that each role in the list should not be an empty

#   @AI-4384 
#   Scenario: verify that the accordion dropdown lets you expand the role to view list of assigned users
#     When I click the accordion dropdown for the Administrator role
#     Then I should see a list of users assigned to the Administrator role

#   @AI-4384 
#   Scenario: verify that the assigned user count should be match with the expanded user list
#     When I click the accordion dropdown for the Administrator role
#     Then verify that assigned user count should be match with expanded user list count

#   @AI-4385 @beta
#   Scenario: verify that user has been assigned and toast notification is triggered to confirm
#     When I click on assign role button
#     And I select email "automation_user1@ailevatetest.onmicrosoft.com" from email dropdown
#     And I select the "Contributor" role from dropdown
#     And I click on Add Role button
#     Then verify that "User Assigned to Role" toast notification should be displayed

#   @AI-4385 @beta
#   Scenario: verify that role assigned user should be displayed in list
#     When I click on accordion dropdown for the Contributor role
#     Then verify that "automation_user1@ailevatetest.onmicrosoft.com" user should be displayed into the list

#   @AI-4389 
#   Scenario: verify that remove user button should be displayed after selecting user from list
#     When I click on accordion dropdown for the Contributor role
#     And I click on "automationcontributor@ailevatetest.onmicrosoft.com" user from list
#     Then verify that remove users option should be displayed

#   @AI-4389 
#   Scenario: verify that remove user confirmation pop up should be displayed
#     When I click on accordion dropdown for the Contributor role
#     And I click on "automationcontributor@ailevatetest.onmicrosoft.com" user from list
#     And I click on remove user button
#     Then verify that "Remove User from Role" label should be displayed

#   @AI-4389 @beta
#   Scenario: verify that remove user button in remove user confirmation pop up should be displayed
#     When I click on accordion dropdown for the Contributor role
#     And I click on "automation_user1@ailevatetest.onmicrosoft.com" user from list
#     And I click on remove user button
#     Then verify that remove users button should be displayed

#   @AI-4389 @beta
#   Scenario: verify that cancel button in remove user confirmation pop up should be displayed
#     When I click on accordion dropdown for the Contributor role
#     And I click on "automation_user1@ailevatetest.onmicrosoft.com" user from list
#     And I click on remove user button
#     Then verify that cancel button should be displayed

#   @AI-4389 @beta
#   Scenario: verify that user should be removed from list after removing
#     When I click on accordion dropdown for the Contributor role
#     And I click on "automation_user1@ailevatetest.onmicrosoft.com" user from list
#     And I click on remove user button
#     And I click on remove user button from pop up
#     Then verify that "User Removed from Role" toast notification should be displayed

#   @AI-4389 @beta
#   Scenario: verify that removed user should not be displayed into the list
#     When I click on accordion dropdown for the Contributor role
#     Then verify that removed user "automation_user1@ailevatetest.onmicrosoft.com" should not be present into the list

#   @AI-4387 @beta
#   Scenario: verify that I can use the search bar to filter users by email
#     When I click on assign role button
#     And I enter the "automation_user1@ailevatetest.onmicrosoft.com" in the search textbox
#     Then verify that only "automation_user1@ailevatetest.onmicrosoft.com" should be displayed in the list

#   @AI-4387 @beta
#   Scenario: verify that no result found message should be displayed
#     When I click on assign role button
#     And I enter the "asdadad" in the search textbox
#     Then verify that No result found message should be displayed

#   @AI-4388 
#   Scenario Outline: Verify "Add to <Role> Role" button is disabled until users are selected
#     When I click on assign role button
#     And I select the "<Role>" role from dropdown
#     Then verify that add to role button should be disabled

#     Examples:
#       | Role          |
#       | Administrator |
#       | Contributor   |
#       | Viewer        |

#   @AI-4388 @beta
#   Scenario: Verify that Add to role button is disabled until role is selected
#     When I click on assign role button
#     And I select email "automation_user1@ailevatetest.onmicrosoft.com" from email dropdown
#     Then verify that add to role button should be disabled

#   @AI-4388 @beta
#   Scenario Outline: Verify that "Add to <Role> Role" button is enabled after users are selected
#     When I click on assign role button
#     And I select email "automation_user1@ailevatetest.onmicrosoft.com" from email dropdown
#     And I select the "<Role>" role from dropdown
#     Then verify that add to role button should be enabled

#     Examples:
#       | Role          |
#       | Administrator |
#       | Contributor   |
#       | Viewer        |

#   @AI-4391 @beta
#   Scenario Outline: Verify that "Add to <Role button> Role" button is displayed
#     When I click on assign role button
#     And I select email "automation_user1@ailevatetest.onmicrosoft.com" from email dropdown
#     And I select the "<Role>" role from dropdown
#     Then verify that "Add to <Role button> Role" button should be displayed

#     Examples:
#       | Role          | Role button |
#       | Administrator | Admin       |
#       | Contributor   | Contributor |
#       | Viewer        | Viewer      |

#   @AI-4391 @beta
#   Scenario Outline: Verify that loading animation or indicator should be displayed after assigning "<Role>" role
#     When I click on assign role button
#     And I select email "<User>" from email dropdown
#     And I select the "<Role>" role from dropdown
#     And I click on Add Role button
#     Then verify that a loading animation or indicator should be displayed

#     Examples:
#       | User                                               | Role          |
#       | automationcontributor@ailevatetest.onmicrosoft.com | Contributor   |
#       | automationadmin@ailevatetest.onmicrosoft.com       | Administrator |
#       | automationviewer@ailevatetest.onmicrosoft.com      | Viewer        |

#   @AI-8020 
#   Scenario: Verify that Revenue Recovery - Roles title should be displayed
#     Then verify that "Revenue Recovery - Roles" page title should be displayed

#   @AI-8020 
#   Scenario: Verify that Revenue Recovery - Assign Role to Users title should be displayed
#     When I click on assign role button
#     Then verify that "Revenue Recovery - Assign Role to Users" page title should be displayed