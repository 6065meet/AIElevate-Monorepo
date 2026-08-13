# !/usr/bin/python3
"""
Methods to clean-up test-data created by the automation scripts.
"""
import requests

from constants import Configuration

verify_certificate = False
data_service_base_url = Configuration.SERVICE_AI_DATA_BASE_URL
# Explicitly specified "static - do not delete" as the organization name,
# to avoid deleting that organization if the condition check is failed due to any reason.
test_organizations = ["static - do not delete"]
# Explicitly specified test@gmail.com email address to avoid deleting that user account,
# if the condition check is failed due to any reason.
test_user_accounts = [
    "api_automation_user1@ailevatetest.onmicrosoft.com", "api_automation_user2@ailevatetest.onmicrosoft.com",
    "automationadmin@ailevatetest.onmicrosoft.com", "apiautomationviewer@ailevatetest.onmicrosoft.com",
    "apiautomationviewer@ailevate0staging.onmicrosoft.com", "test@gmail.com", 
    "automationdefaultroletest@ailevatetest.onmicrosoft.com","automationcontributor@ailevatetest.onmicrosoft.com", 
    "automationviewer@ailevatetest.onmicrosoft.com", "automation_user1@ailevatetest.onmicrosoft.com",
    "automation.noaccess.user@ailevate.com", "automation_user2@ailevatetest.onmicrosoft.com",
    "api_automation_user1@ailevate0dev.onmicrosoft.com", "automation_user1@ailevate0dev.onmicrosoft.com"
]


def cleanup_organization_data():
    """ Delete organizations and connections created by automation scripts if existed,
    except the ones mentioned in the test_organizations list. """
    organizations = requests.get(url="{}/api/v1/data/indices/organizations/docs?size=1000"
                                 .format(data_service_base_url), verify=verify_certificate)
    assert organizations.status_code == 200, ("Failed to fetch organizations from data service with status code {}"
                                              .format(organizations.status_code))
    organizations_json = organizations.json()
    for organization in organizations_json["docs"]:
        organization_name = organization["name"].lower()
        if ("automation" in organization_name and "claim automation" not in organization_name and
                organization_name not in [test_organization.lower() for test_organization in test_organizations]):
            organization_id = organization["id"]
            connection_id = organization["connection_id"]
            delete_connection = requests.delete("{}/api/v1/data/indices/connections/{}?refresh=true"
                                                .format(data_service_base_url, connection_id),
                                                verify=verify_certificate)

            # Make cleanup idempotent:
            # 200 = deleted, 404 = already deleted/not present
            if delete_connection.status_code == 404:
                print("Connection {} not found (404). Skipping.".format(connection_id))
            else:
                assert delete_connection.status_code == 200, ("Failed to delete connection {} with status code {}"
                                                              .format(connection_id, delete_connection.status_code))

            delete_organization = requests.delete("{}/api/v1/data/indices/organizations/{}?refresh=true"
                                                  .format(data_service_base_url, organization_id),
                                                  verify=verify_certificate)
            assert delete_organization.status_code == 200, ("Failed to delete organization {} with status code {}"
                                                            .format(organization_id, delete_organization.status_code))
            print("Organization with name {} and ID {} having connection ID {} is deleted successfully."
                  .format(organization_name, organization_id, connection_id))


def cleanup_user_accounts():
    """ Delete user accounts created by automation scripts if exists, except the ones mentioned in the test_user_accounts list. """
    users = requests.get(url="{}/api/v1/data/indices/users/docs?size=1000"
                         .format(data_service_base_url), verify=verify_certificate)
    assert users.status_code == 200, ("Failed to fetch users from data service with status code {}"
                                      .format(users.status_code))
    users_json = users.json()
    for user_data in users_json["docs"]:
        user_email = user_data["user"]["email"].lower()
        should_delete = False
        # Delete if matches api_automation_ pattern and not in test_user_accounts
        if ("api_automation_" in user_email and
                user_email not in [test_user_account.lower() for test_user_account in test_user_accounts]):
            should_delete = True
        # Delete if matches AutomationAddDelete_ pattern
        if user_email.startswith("automationadddelete_"):
            should_delete = True
        # Delete if matches specific emails
        if user_email in [
            "bulkuserassign1@ailevate.com",
            "bulkuserassign2@ailevate.com",
            "automationsignup_test@ailevatetest.onmicrosoft.com",
            "ehradmin@ailevatetest.onmicrosoft.com"
        ]:
            should_delete = True
        if should_delete:
            user_id = user_data["id"]
            delete_user = requests.delete("{}/api/v1/data/indices/users/{}?refresh=true"
                                          .format(data_service_base_url, user_id), verify=verify_certificate)
            assert delete_user.status_code == 200, ("Failed to delete user {} with status code {}"
                                                    .format(user_id, delete_user.status_code))
            print("User Account with email {} is deleted successfully.".format(user_email))


def validate_organizations():
    """ Validate only expected Organizations exist after clean-up. """
    organizations = requests.get(url="{}/api/v1/data/indices/organizations/docs?size=1000"
                                 .format(data_service_base_url), verify=verify_certificate)
    assert organizations.status_code == 200, ("Failed to fetch organizations from data service with status code {}"
                                              .format(organizations.status_code))
    organizations_json = organizations.json()
    for organization in organizations_json["docs"]:
        organization_name = organization["name"].lower()
        if ("automation" in organization_name and "claim automation" not in organization_name and
                organization_name not in [test_organization.lower() for test_organization in test_organizations]):
            raise AssertionError("Organization with name {} is found after clean-up, which is not expected."
                                 .format(organization_name))
    print("Validation passed. Only expected Organizations exist after clean-up.")


def validate_user_accounts():
    """ Validate only expected user accounts exist after clean-up. """
    users = requests.get(url="{}/api/v1/data/indices/users/docs?size=1000"
                         .format(data_service_base_url), verify=verify_certificate)
    assert users.status_code == 200, ("Failed to fetch users from data service with status code {}"
                                      .format(users.status_code))
    users_json = users.json()
    for user_data in users_json["docs"]:
        user_email = user_data["user"]["email"].lower()
        should_not_exist = False
        if ("api_automation_" in user_email and
                user_email not in [test_user_account.lower() for test_user_account in test_user_accounts]):
            should_not_exist = True
        if user_email.startswith("automationadddelete_"):
            should_not_exist = True
        if user_email in [
            "bulkuserassign1@ailevate.com",
            "bulkuserassign2@ailevate.com",
            "automationsignup_test@ailevatetest.onmicrosoft.com",
            "ehradmin@ailevatetest.onmicrosoft.com"
        ]:
            should_not_exist = True
        if should_not_exist:
            raise AssertionError("User account with email {} is found after clean-up, which is not expected."
                                 .format(user_email))
    print("Validation passed. Only expected User Accounts exist after clean-up.")


if __name__ == '__main__':
    cleanup_organization_data()
    cleanup_user_accounts()
    validate_organizations()
    validate_user_accounts()
