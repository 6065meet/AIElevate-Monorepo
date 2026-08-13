# !/usr/bin/python3
"""
Methods to clean-up test-data created by the automation scripts for the specified build, and validate the clean-up is successful.
"""
import argparse

import requests

from constants import Configuration

verify_certificate = False


def service_ai_data_base_url(command_line_arguments):
    """ Get service-ai-data base URL based on the provided namespace. """
    return Configuration.SERVICE_AI_DATA_BASE_URL.format(namespace=command_line_arguments.namespace)


def cleanup_organization_data(command_line_arguments):
    """ Delete Organizations and Connections created by automation scripts with name having the supplied build ID, 
        if they exist. """
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    organizations = requests.get(url="{}/api/v1/data/indices/organizations/docs?size=1000"
                                 .format(data_service_base_url), verify=verify_certificate)
    assert organizations.status_code == 200, ("Failed to fetch organizations from data service with status code {}"
                                              .format(organizations.status_code))
    organizations_json = organizations.json()
    for organization in organizations_json["docs"]:
        organization_name = None
        if "name" in organization and isinstance(organization["name"], str):
            organization_name = organization["name"].lower()
        if organization_name and build_id_pattern in organization_name and "automation" in organization_name:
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
    """ Delete User Accounts created by automation scripts with email having the supplied build ID, if they exist. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    users = requests.get(url="{}/api/v1/data/indices/users/docs?size=1000"
                         .format(data_service_base_url), verify=verify_certificate)
    assert users.status_code == 200, ("Failed to fetch users from data service with status code {}"
                                      .format(users.status_code))
    users_json = users.json()
    for user_data in users_json["docs"]:
        user_email = user_data["user"]["email"].lower()
        if build_id_pattern in user_email and "automation" in user_email:
            user_id = user_data["id"]
            delete_user = requests.delete("{}/api/v1/data/indices/users/{}?refresh=true"
                                          .format(data_service_base_url, user_id), verify=verify_certificate)
            # Make cleanup idempotent:
            # 200 = deleted, 404 = already deleted/not present
            if delete_user.status_code == 404:
                print("User Account {} not found (404). Skipping.".format(user_id))
            else:
                assert delete_user.status_code == 200, ("Failed to delete user {} with status code {}"
                                                        .format(user_id, delete_user.status_code))
            print("User Account with email {} is deleted successfully.".format(user_email))


def cleanup_email_digest_scheduler(command_line_arguments):
    """ Delete Email Digest Scheduler created by automation scripts with scheduler having the supplied build ID, if they exist. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    schedulers = requests.get(
        url="{}/api/v1/data/indices/email_digest_schedulers/docs?size=1000".format(data_service_base_url),
        verify=verify_certificate
    )
    assert schedulers.status_code == 200, (
        "Failed to fetch schedulers from data service with status code {}".format(schedulers.status_code)
    )
    schedulers_json = schedulers.json()

    for schedulers_data in schedulers_json["docs"]:
        schedulers_digest = schedulers_data["description"].lower()
        if build_id_pattern in schedulers_digest and "automation" in schedulers_digest:
            scheduler_id = schedulers_data["id"]
            delete_digest = requests.delete(
                "{}/api/v1/data/indices/email_digest_schedulers/{}?refresh=true".format(
                    data_service_base_url, scheduler_id
                ),
                verify=verify_certificate
            )
            if delete_digest.status_code == 404:
                print("Email Digest Scheduler {} not found (404). Skipping.".format(scheduler_id))
            else:
                assert delete_digest.status_code == 200, (
                    "Failed to delete email digest scheduler {} with status code {}".format(
                        scheduler_id, delete_digest.status_code
                    )
                )
            print("Email Digest Scheduler '{}' deleted successfully.".format(schedulers_digest))


def cleanup_mcp_tools(command_line_arguments):
    """ Delete MCP tools created by automation scripts with name having the supplied build ID, 
        if they exist. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    mcp_tools = requests.get(url="{}/api/v1/data/indices/tools/docs?size=1000"
                             .format(data_service_base_url), verify=verify_certificate)
    assert mcp_tools.status_code == 200, ("Failed to fetch tools from data service with status code {}"
                                          .format(mcp_tools.status_code))
    mcp_tools_json = mcp_tools.json()
    for tool_data in mcp_tools_json["docs"]:
        tool_name = tool_data["name"].lower()
        if build_id_pattern in tool_name and "automation" in tool_name:
            tool_id = tool_data["id"]
            delete_tool = requests.delete("{}/api/v1/data/indices/tools/{}?refresh=true"
                                          .format(data_service_base_url, tool_id), verify=verify_certificate)
            # Make cleanup idempotent:
            # 200 = deleted, 404 = already deleted/not present
            if delete_tool.status_code == 404:
                print("MCP Tool {} not found (404). Skipping.".format(tool_id))
            else:
                assert delete_tool.status_code == 200, ("Failed to delete MCP tool {} with status code {}"
                                                        .format(tool_id, delete_tool.status_code))
            print("MCP Tool with name {} is deleted successfully.".format(tool_name))


def cleanup_contracts(command_line_arguments):
    """ Delete Contracts created by automation scripts with name having the supplied build ID, 
        if they exist. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    contracts = requests.get(url="{}/api/v1/data/indices/truepay_contracts/docs?size=1000"
                             .format(data_service_base_url), verify=verify_certificate)
    assert contracts.status_code == 200, ("Failed to fetch contracts from data service with status code {}"
                                          .format(contracts.status_code))
    contracts_json = contracts.json()
    for contract_data in contracts_json["docs"]:
        if "contract_name" in contract_data and isinstance(contract_data["contract_name"], str):
            contract_name = contract_data["contract_name"].lower()
            if build_id_pattern in contract_name and "automation" in contract_name:
                contract_id = contract_data["id"]
                delete_contract = requests.delete("{}/api/v1/data/indices/truepay_contracts/{}?refresh=true"
                                                  .format(data_service_base_url, contract_id), 
                                                  verify=verify_certificate)
                # Make cleanup idempotent:
                # 200 = deleted, 404 = already deleted/not present
                if delete_contract.status_code == 404:
                    print("Contract {} not found (404). Skipping.".format(contract_id))
                else:
                    assert delete_contract.status_code == 200, ("Failed to delete contract {} with status code {}"
                                                                .format(contract_id, delete_contract.status_code))
                print("Contract with name {} is deleted successfully.".format(contract_name))


def cleanup_contract_standard_charges(command_line_arguments):
    """ Delete Contract Standard Charges created by automation scripts with name having the supplied build ID, 
        if they exist. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    standard_charges = requests.get(url="{}/api/v1/data/indices/contract_standard_charges/docs?size=1000"
                                    .format(data_service_base_url), verify=verify_certificate)
    assert standard_charges.status_code == 200, \
        ("Failed to fetch contract standard charges from data service with status code {}"
         .format(standard_charges.status_code))
    standard_charges_json = standard_charges.json()
    for charge_data in standard_charges_json["docs"]:
        if "contract_name" in charge_data and isinstance(charge_data["contract_name"], str):
            charge_name = charge_data["contract_name"].lower()
            if build_id_pattern in charge_name and "automation" in charge_name:
                charge_id = charge_data["id"]
                delete_charge = requests.delete("{}/api/v1/data/indices/contract_standard_charges/{}?refresh=true"
                                                .format(data_service_base_url, charge_id), verify=verify_certificate)
                # Make cleanup idempotent:
                # 200 = deleted, 404 = already deleted/not present
                if delete_charge.status_code == 404:
                    print("Contract Standard Charge {} not found (404). Skipping.".format(charge_id))
                else:
                    assert delete_charge.status_code == 200, \
                        ("Failed to delete contract standard charge {} with status code {}"
                         .format(charge_id, delete_charge.status_code))
                print("Contract Standard Charge with name {} is deleted successfully.".format(charge_name))


def validate_organizations(command_line_arguments):
    """ Validate only expected Organizations exist after clean-up. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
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
        if organization_name and build_id_pattern in organization_name and "automation" in organization_name:
            raise AssertionError("Organization with name {} is found after clean-up, which is not expected."
                                 .format(organization_name))
    print("Validation passed. Only expected Organizations exist after clean-up.")


def validate_user_accounts(command_line_arguments):
    """ Validate only expected user accounts exist after clean-up. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    users = requests.get(url="{}/api/v1/data/indices/users/docs?size=1000"
                         .format(data_service_base_url), verify=verify_certificate)
    assert users.status_code == 200, ("Failed to fetch users from data service with status code {}"
                                      .format(users.status_code))
    users_json = users.json()
    for user_data in users_json["docs"]:
        user_email = user_data["user"]["email"].lower()
        if build_id_pattern in user_email and "automation" in user_email:
            raise AssertionError("User account with email {} is found after clean-up, which is not expected."
                                 .format(user_email))
    print("Validation passed. Only expected User Accounts exist after clean-up.")


def validate_email_digest_schedulers(command_line_arguments):
    """ Validate only expected email digest schedulers exist after clean-up. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    schedulers = requests.get(
        url="{}/api/v1/data/indices/email_digest_schedulers/docs?size=1000"
        .format(data_service_base_url),
        verify=verify_certificate)
    assert schedulers.status_code == 200, \
        ("Failed to fetch schedulers from data service with status code {}"
         .format(schedulers.status_code))
    schedulers_json = schedulers.json()
    for scheduler_data in schedulers_json["docs"]:
        scheduler_description = scheduler_data["description"].lower()
        if build_id_pattern in scheduler_description and "automation" in scheduler_description:
            raise AssertionError(
                "Email digest scheduler '{}' is found after clean-up, which is not expected."
                .format(scheduler_description))
    print("Validation passed. Only expected Email Digest Schedulers exist after clean-up.")


def validate_mcp_tools(command_line_arguments):
    """ Validate only expected MCP tools exist after clean-up. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    mcp_tools = requests.get(url="{}/api/v1/data/indices/tools/docs?size=1000"
                             .format(data_service_base_url), verify=verify_certificate)
    assert mcp_tools.status_code == 200, ("Failed to fetch tools from data service with status code {}"
                                          .format(mcp_tools.status_code))
    mcp_tools_json = mcp_tools.json()
    for tool_data in mcp_tools_json["docs"]:
        tool_name = tool_data["name"].lower()
        if build_id_pattern in tool_name and "automation" in tool_name:
            raise AssertionError("MCP Tool with name {} is found after clean-up, which is not expected."
                                 .format(tool_name))
    print("Validation passed. Only expected MCP Tools exist after clean-up.")


def validate_contracts(command_line_arguments):
    """ Validate only expected Contracts exist after clean-up. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    contracts = requests.get(url="{}/api/v1/data/indices/truepay_contracts/docs?size=1000"
                             .format(data_service_base_url), verify=verify_certificate)
    assert contracts.status_code == 200, ("Failed to fetch contracts from data service with status code {}"
                                          .format(contracts.status_code))
    contracts_json = contracts.json()
    for contract_data in contracts_json["docs"]:
        if "contract_name" in contract_data and isinstance(contract_data["contract_name"], str):
            contract_name = contract_data["contract_name"].lower()
            if build_id_pattern in contract_name and "automation" in contract_name:
                raise AssertionError("Contract with name {} is found after clean-up, which is not expected."
                                     .format(contract_name))
    print("Validation passed. Only expected Contracts exist after clean-up.")


def validate_contract_standard_charges(command_line_arguments):
    """ Validate only expected Contract Standard Charges exist after clean-up. """
    build_id = str(command_line_arguments.build_id)
    build_id_pattern = "build{}".format(build_id)
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    standard_charges = requests.get(url="{}/api/v1/data/indices/contract_standard_charges/docs?size=1000"
                                    .format(data_service_base_url), verify=verify_certificate)
    assert standard_charges.status_code == 200, \
        ("Failed to fetch contract standard charges from data service with status code {}"
         .format(standard_charges.status_code))
    standard_charges_json = standard_charges.json()
    for charge_data in standard_charges_json["docs"]:
        if "contract_name" in charge_data and isinstance(charge_data["contract_name"], str):
            charge_name = charge_data["contract_name"].lower()
            if build_id_pattern in charge_name and "automation" in charge_name:
                raise AssertionError("Contract Standard Charge with name {} is found after clean-up, "
                                     "which is not expected.".format(charge_name))
    print("Validation passed. Only expected Contract Standard Charges exist after clean-up.")


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('-b', '--build_id', type=str, required=True,
                        help='Build ID to identify test data created by the automation scripts. '
                             'This is a mandatory parameter. The clean-up process will check '
                             'the build ID when determining whether to delete an organization or user account.')
    parser.add_argument('-n', '--namespace', type=str, required=False, default="ai",
                        help='Namespace to identify the environment for clean-up. Default value is "ai".')
    args = parser.parse_args()
    service_ai_data_base_url(args)
    cleanup_organization_data(args)
    cleanup_user_accounts(args)
    cleanup_email_digest_scheduler(args)
    cleanup_mcp_tools(args)
    cleanup_contract_standard_charges(args)
    cleanup_contracts(args)
    validate_organizations(args)
    validate_user_accounts(args)
    validate_email_digest_schedulers(args)
    validate_mcp_tools(args)
    validate_contract_standard_charges(args)
    validate_contracts(args)
