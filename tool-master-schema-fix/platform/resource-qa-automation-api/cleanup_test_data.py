# !/usr/bin/python3
"""
Methods to clean-up test-data created by the automation scripts.
"""
import argparse

import requests

from constants import Configuration

verify_certificate = False
# Explicitly specified organization name list, to avoid deleting that organization 
# if the condition check is failed due to any reason.
test_organizations = ["static - do not delete", "athena - do not delete"]
# Explicitly specified test email addresses to avoid deleting those user accounts,
# if the condition check is failed due to any reason.
test_user_accounts = [
    "automationadmin@ailevatetest.onmicrosoft.com", "automationdefaultroletest@ailevatetest.onmicrosoft.com",
    "automationcontributor@ailevatetest.onmicrosoft.com", "automationviewer@ailevatetest.onmicrosoft.com",
    "automation_user1@ailevatetest.onmicrosoft.com", "automation.noaccess.user@ailevate.com",
    "automation_user2@ailevatetest.onmicrosoft.com", "automation_user1@ailevate0dev.onmicrosoft.com"
]


def service_ai_data_base_url(command_line_arguments):
    """ Get service-ai-data base URL based on the provided namespace. """
    return Configuration.SERVICE_AI_DATA_BASE_URL.format(namespace=command_line_arguments.namespace)


def cleanup_organization_data(command_line_arguments):
    """ Delete organizations and connections created by automation scripts if existed,
    except the ones mentioned in the test_organizations list. """
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    organizations = requests.get(url="{}/api/v1/data/indices/organizations/docs?size=1000"
                                 .format(data_service_base_url), verify=verify_certificate)
    assert organizations.status_code == 200, ("Failed to fetch organizations from data service with status code {}"
                                              .format(organizations.status_code))
    organizations_json = organizations.json()
    for organization in organizations_json["docs"]:
        organization_name = None
        if "name" in organization and isinstance(organization["name"], str):
            organization_name = organization["name"].lower()
        # Delete all the automation organizations except specified in the test_organizations list.
        if (organization_name and "automation" in organization_name and
                organization_name not in [test_organization.lower() for test_organization in test_organizations]):
            organization_id = organization["id"]
            connection_id_list = None
            if ("connection_ids" in organization and isinstance(organization["connection_ids"], list)
                    and len(organization["connection_ids"]) > 0):
                connection_id_list = organization["connection_ids"]
            for connection_id in connection_id_list:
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
            print("Organization with name {} and ID {} having connection IDs {} is deleted successfully."
                  .format(organization_name, organization_id,
                          ', '.join(str(connection_id) for connection_id in connection_id_list)))


def cleanup_user_accounts(command_line_arguments):
    """ Delete user accounts created by automation scripts if exists, 
        except the ones mentioned in the test_user_accounts list. """
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    users = requests.get(url="{}/api/v1/data/indices/users/docs?size=1000"
                         .format(data_service_base_url), verify=verify_certificate)
    assert users.status_code == 200, ("Failed to fetch users from data service with status code {}"
                                      .format(users.status_code))
    users_json = users.json()
    for user_data in users_json["docs"]:
        user_email = user_data["user"]["email"].lower()
        should_delete = False
        # Delete if matches api_automation_ pattern and not in test_user_accounts
        if (("uiautomationuser" in user_email or "api_automation_" in user_email) and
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


def validate_organizations(command_line_arguments):
    """ Validate only expected Organizations exist after clean-up. """
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    organizations = requests.get(url="{}/api/v1/data/indices/organizations/docs?size=1000"
                                 .format(data_service_base_url), verify=verify_certificate)
    assert organizations.status_code == 200, ("Failed to fetch organizations from data service with status code {}"
                                              .format(organizations.status_code))
    organizations_json = organizations.json()
    for organization in organizations_json["docs"]:
        organization_name = None
        if "name" in organization and isinstance(organization["name"], str):
            organization_name = organization["name"].lower()
        if (organization_name and "automation" in organization_name and "claim automation" not in organization_name and
                organization_name not in [test_organization.lower() for test_organization in test_organizations]):
            raise AssertionError("Organization with name {} is found after clean-up, which is not expected."
                                 .format(organization_name))
    print("Validation passed. Only expected Organizations exist after clean-up.")


def validate_user_accounts(command_line_arguments):
    """ Validate only expected user accounts exist after clean-up. """
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    users = requests.get(url="{}/api/v1/data/indices/users/docs?size=1000"
                         .format(data_service_base_url), verify=verify_certificate)
    assert users.status_code == 200, ("Failed to fetch users from data service with status code {}"
                                      .format(users.status_code))
    users_json = users.json()
    for user_data in users_json["docs"]:
        user_email = user_data["user"]["email"].lower()
        should_not_exist = False
        if (("internaluiautomationuser_" in user_email or "api_automation_" in user_email) and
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
    parser = argparse.ArgumentParser()
    parser.add_argument('-n', '--namespace', type=str, required=False, default="ai",
                        help='Namespace to identify the environment for clean-up. Default value is "ai".')
    args = parser.parse_args()
    service_ai_data_base_url(args)
    cleanup_organization_data(args)
    cleanup_user_accounts(args)
    validate_organizations(args)
    validate_user_accounts(args)
