# !/usr/bin/python3
"""
Lists automation build data orphaned from previous runs. Audit only — no deletes.
"""
import argparse

import requests

from constants import Configuration

verify_certificate = False


def service_ai_data_base_url(command_line_arguments):
    return Configuration.SERVICE_AI_DATA_BASE_URL.format(namespace=command_line_arguments.namespace)


def list_orphaned_organizations(command_line_arguments):
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    organizations = requests.get(url="{}/api/v1/data/indices/organizations/docs?size=1000"
                                 .format(data_service_base_url), verify=verify_certificate)
    assert organizations.status_code == 200, ("Failed to fetch organizations from data service with status code {}"
                                              .format(organizations.status_code))
    count = 0
    for organization in organizations.json()["docs"]:
        name = organization.get("name", "")
        if isinstance(name, str) and "build" in name.lower() and "automation" in name.lower():
            connection_ids = organization.get("connection_ids", [])
            print("Organization: '{}' | id={} | connection_ids={}".format(
                name, organization["id"], connection_ids))
            count += 1
    print("Orphaned organizations found: {}".format(count))
    return count


def list_orphaned_users(command_line_arguments):
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    users = requests.get(url="{}/api/v1/data/indices/users/docs?size=1000"
                         .format(data_service_base_url), verify=verify_certificate)
    assert users.status_code == 200, ("Failed to fetch users from data service with status code {}"
                                      .format(users.status_code))
    count = 0
    for user_data in users.json()["docs"]:
        email = user_data["user"]["email"].lower()
        if "build" in email and "automation" in email:
            print("User: '{}' | id={}".format(email, user_data["id"]))
            count += 1
    print("Orphaned users found: {}".format(count))
    return count


def list_orphaned_email_digest_schedulers(command_line_arguments):
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    schedulers = requests.get(
        url="{}/api/v1/data/indices/email_digest_schedulers/docs?size=1000".format(data_service_base_url),
        verify=verify_certificate
    )
    assert schedulers.status_code == 200, ("Failed to fetch email digest schedulers from data service with status code {}"
                                           .format(schedulers.status_code))
    count = 0
    for scheduler_data in schedulers.json()["docs"]:
        description = scheduler_data.get("description", "").lower()
        if "build" in description and "automation" in description:
            print("Email Digest Scheduler: '{}' | id={}".format(description, scheduler_data["id"]))
            count += 1
    print("Orphaned email digest schedulers found: {}".format(count))
    return count


def list_orphaned_mcp_tools(command_line_arguments):
    data_service_base_url = service_ai_data_base_url(command_line_arguments)
    mcp_tools = requests.get(url="{}/api/v1/data/indices/tools/docs?size=1000"
                             .format(data_service_base_url), verify=verify_certificate)
    assert mcp_tools.status_code == 200, ("Failed to fetch tools from data service with status code {}"
                                          .format(mcp_tools.status_code))
    count = 0
    for tool_data in mcp_tools.json()["docs"]:
        name = tool_data.get("name", "").lower()
        if "build" in name and "automation" in name:
            print("MCP Tool: '{}' | id={}".format(name, tool_data["id"]))
            count += 1
    print("Orphaned MCP tools found: {}".format(count))
    return count


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('-n', '--namespace', type=str, required=False, default="ai",
                        help='Namespace to identify the environment. Default value is "ai".')
    args = parser.parse_args()
    service_ai_data_base_url(args)
    orgs = list_orphaned_organizations(args)
    users = list_orphaned_users(args)
    schedulers = list_orphaned_email_digest_schedulers(args)
    tools = list_orphaned_mcp_tools(args)
    print("\n=== Orphaned Automation Build Data Summary ===")
    print("Organizations:           {}".format(orgs))
    print("Users:                   {}".format(users))
    print("Email Digest Schedulers: {}".format(schedulers))
    print("MCP Tools:               {}".format(tools))
    print("Total:                   {}".format(orgs + users + schedulers + tools))
