@securitysettings
Feature: Authentication Security Settings UI Verification

    Background:
        Given I am on the Dashboard page
        When I click on the Config link in the left panel

    @AI-6792 @stable
    Scenario: Verify the user is able to navigate to security settings page
        When I click on security settings page from authentication section
        Then verify that "Security Settings" page header should be displayed after clicking on security settings link

    @AI-6792 @intensive
    Scenario: Verify the user is able to navigate to security settings page from url
        When I visit the "/config/security-settings" page
        Then verify that "Security Settings" page header should be displayed after clicking on security settings link

    @AI-6793 @AI-6794 @stable
    Scenario: Verify the components on the security settings page
        When I click on security settings page from authentication section
        Then verify that "Revenue Recovery - Security Settings" page title should be displayed
        And verify that "Manage access controls to enhance security and restrict unauthorized access." sub header should be visible
        And verify that "IP Allow List" IP section should be visible
        And verify that "Trusted Domain List" trusted domain section should be visible

    @AI-6796 @stable
    Scenario: Verify that user see first empty record to add Allowed IPs and Trusted Domains
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        Then verify that "Input IP address" placeholder should be displayed
        And verify that "Add description" desc placeholder should be displayed
        And verify that disabled trash icon should be displayed in ip allowed list
        And verify that Add ip address button should be disabled

    @AI-6910 @intensive
    Scenario: Verify that error message should be appear after entering the invalid domain "<domain>" name
        When I click on security settings page from authentication section
        And I turned on the toggle for the trusted domain list
        And I enter the "<domain>" in domain name textbox
        And I click on save button
        Then verify that invalid domain error "Invalid domain format." should be displayed
        When I click on trash icon to remove domain name
        And I turned off the toggle for the trusted domain list

        Examples:
            | domain                                                                                                       |
            | abcdedf                                                                                                      |
            | example..com                                                                                                 |
            | my_site.com                                                                                                  |
            | -abc.com                                                                                                     |
            | abc-.com                                                                                                     |
            | abc@123.com                                                                                                  |
            | abc#def.com                                                                                                  |
            | abc..def.com                                                                                                 |
            | toolonglabeltoolonsadasdadsadsadadssadasdsadasdsadasdasdasdadsadglabeltoolonglabeltoolonglabeltoolonglab.com |
            | domain_with space.com                                                                                        |
            | com                                                                                                          |
            | https://gmail.co.in                                                                                          |
            | http://gujarat.gov.in                                                                                        |

    @AI-6910 @intensive
    Scenario: Verify that error message should not be appear after entering the valid domain "<domain>" name
        When I click on security settings page from authentication section
        And I turned on the toggle for the trusted domain list
        And I enter the "<domain>" in domain name textbox
        And I click on save button
        Then verify that invalid domain error should not be displayed
        When I turned off the toggle for the trusted domain list


        Examples:
            | domain                |
            | example.com           |
            | sub.example.com       |
            | my-site.org           |
            | test123.net           |
            | abc.def.ghi           |
            | hello-world.io        |
            | xn--bcher-kva.example |
            | Example.COM           |
            | google.eu             |

    @AI-6909 @intensive
    Scenario: Verify that error message should be appear after entering the invalid ip "<ip_address>" address
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        And I enter the "<ip_address>" in ip address textbox
        And I click on save button
        Then verify that invalid ip address error "Invalid IP address format." should be displayed

        Examples:
            | ip_address                           |
            | 256.100.50.25                        |
            | 192.168.1                            |
            | 192.168.1.1.1                        |
            | 192.168.01.1                         |
            | abc.def.ghi.jkl                      |
            | 192.168.-1.5                         |
            | ...                                  |
            | 2001:db8:85a3::8a2e::7334            |
            | 2001:db8:85a3:0:0:8a2e:370:7334:1234 |
            | 2001:dg8:85a3::8a2e:370:7334         |
            | 2001:0db8:85a3                       |
            | :::1                                 |

    @AI-6909 @intensive
    Scenario: Verify that error message should not be appear after entering the valid ip "<ip_address>" address
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        And I enter the "<ip_address>" in ip address textbox
        And I click on save button
        Then verify that invalid ip address error should not be displayed

        Examples:
            | ip_address      |
            | 192.168.0.1     |
            | 0.0.0.0         |
            | 255.255.255.255 |
            | 8.8.8.8         |
            | 127.0.0.1       |
            | 172.16.254.1    |
            | fe80::          |
            | ::              |

    @AI-6908 @stable
    Scenario: Verify that user is able to add and remove domain and changes should stay there after refershing the page
        When I click on security settings page from authentication section
        And I turned on the toggle for the trusted domain list
        And I enter the "ailevatetest.onmicrosoft.com" in domain name textbox
        And I enter the "Test Description" in domain desc textbox
        And I click on save button
        Then verify that "Successfully Saved" toast message is displayed
        When I reload the page
        Then verify that "ailevatetest.onmicrosoft.com" should be displayed in domain name textbox
        When I click on trash icon to remove domain name
        And I turned off the toggle for the trusted domain list
        And I click on save button
        Then verify that "Successfully Saved" toast message is displayed

    @AI-6907 @intensive
    Scenario: Verify that domain description field does not accept the space as an input
        When I click on security settings page from authentication section
        And I turned on the toggle for the trusted domain list
        And I enter the "   " in domain desc textbox
        And I click on save button
        Then verify that "Description is required." domain description error should be displayed

    @AI-6907 @intensive
    Scenario: Verify that ip description field does not accept the space as an input
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        And I enter the "  " in ip address description textbox
        And I click on save button
        Then verify that "Description is required." ip address description error should be displayed

    @AI-6801 @stable
    Scenario: Verify that save button should be enabled after doing some changes on page
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        Then verify that save button should be enabled

    @AI-6800 @stable
    Scenario: Verify that trash icon is enabled as soon as valid ip address added in IP field
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        And I enter the "127.0.0.1" in ip address description textbox
        Then verify that ip address trash Icon should be enabled

    @AI-6800 @stable
    Scenario: Verify that trash icon is enabled as soon as valid domain added in domain field
        When I click on security settings page from authentication section
        And I turned on the toggle for the trusted domain list
        And I enter the "ailevatetest.onmicrosoft.com" in domain name textbox
        Then verify that domain trash Icon should be enabled
        When I click on trash icon to remove domain name
        And I turned off the toggle for the trusted domain list

    @AI-6800 @stable
    Scenario: Verify that trash icon is enabled as soon as valid ip address desc added in IP field
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        And I enter the "Test Description" in ip address desc textbox
        Then verify that ip address trash Icon should be enabled

    @AI-6800 @stable
    Scenario: Verify that trash icon is enabled as soon as valid domain desc added in domain field
        When I click on security settings page from authentication section
        And I turned on the toggle for the trusted domain list
        And I enter the "Test Description" in domain desc textbox
        Then verify that domain trash Icon should be enabled

    @stable
    Scenario: Verify the components of the Leave anyway popup
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        And I click on Microsoft link from authentication section
        Then verify that "Leave without Saving?" pop up should be displayed
        And verify that Leave Anyway button should be displayed
        And verify that back button should be displayed in Leave anyway dialog

    @stable
    Scenario: Verify that after clicking on the back button, changes should stay persist
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        And I click on Microsoft link from authentication section
        And I click on back button from leave anyway popup
        Then verify that Ip list toggle should be enabled

    @stable
    Scenario: Verify that after clicking on Leave anyway button, changes should not be present
        When I click on security settings page from authentication section
        And I turned on the toggle for the IP Allow list
        And I click on Microsoft link from authentication section
        And I click on leave anyway button
        When I click on security settings page from authentication section
        Then verify that Ip list toggle should be disabled