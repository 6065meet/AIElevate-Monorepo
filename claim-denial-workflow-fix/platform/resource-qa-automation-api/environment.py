# !/usr/bin/python3
"""
Initialize the test environment for the API tests.
Please note that, there two types of global variables are used in this file.
One is at context level to store ids/names of entities created by the fixtures. e.g. context.organization_id.
Context level variables are used to store values variables across the test-cases of entire test-suite
e.g. context.base_url in before_all method.
Another one is context.global_variables, to store values at feature-file level. This is used to pass the variable
values between steps of the scenario. But it can be used to pass the variable values between scenarios of same feature
file if needed.
"""
import asyncio
import base64
import json
import logging
import operator
import os
import time

from behave import fixture, use_fixture
from prettytable import PrettyTable

from config.config import get_environment_config, configure_logger
from constants import APIRetry
from constants import Configuration
from helpers.api_requests import send_request
from helpers.email_address_generator import generate_unique_random_email_address
from helpers.json_utility import load_test_data
from helpers.login_scripts import login_and_get_sid
from helpers.validate_claims_exist import claim_exist

configure_logger()


def _get_userdata_config(context, key, default=None):
    """ Get value of configuration from behave.ini -> behave.userdata """
    user_data = context.config.userdata.get(key, default)
    if key in ("user_email", "user_password") and '<user_account' in user_data:
        raise RuntimeError("user_email and user_password must be supplied to behave command using -D argument.")
    if str(user_data).lower() == "yes":
        user_data = True
    if str(user_data).lower() == "no":
        user_data = False
    return user_data


def before_all(context):
    """Initialize the context before all tests run."""
    user_email = _get_userdata_config(context, "user_email", "")
    user_password = _get_userdata_config(context, "user_password", "")
    environment_type = _get_userdata_config(context, "environment", "test")
    ehr_connection_password = _get_userdata_config(context, "ehr_connection_password", "")
    context.ehr_connection_backend_password = ehr_connection_password
    api_suffix = _get_userdata_config(context, "api_suffix", "")
    if ehr_connection_password:
        ehr_connection_password = base64.b64encode(ehr_connection_password.encode('utf-8')).decode()
    context.ehr_connection_password = ehr_connection_password
    context.restricted_domain_user_email = _get_userdata_config(context, "restricted_domain_user_email", "")
    context.restricted_domain_user_password = _get_userdata_config(context, "restricted_domain_user_password", "")
    env_config = get_environment_config(environment_type, api_suffix)
    app_url, base_url = env_config["app_url"], env_config["base_url"]
    context.app_url = app_url
    context.base_url = base_url
    context.env_base_url = base_url
    login_start = _get_userdata_config(context, "login_start", "/api/auth/openid")
    context.login_start = login_start
    context.headless = _get_userdata_config(context, "headless", True)
    context.ignore_tls = _get_userdata_config(context, "ignore_tls", False)

    # Get connect.sid
    try:
        sid_value = asyncio.run(login_and_get_sid(context, user_email, user_password))
    except Exception as login_error:
        raise RuntimeError("Login failed: {}".format(login_error))

    # Save connect.sid in Behave's context
    context.auth_cookie = {"connect.sid": sid_value}


def after_all(context):
    """ Generate results in tabular format after tests have run. """
    if os.path.exists("results.json"):
        time.sleep(10)
        try:
            with open("results.json", "r") as json_file:
                json_data = json_file.read().strip()
                if not json_data.endswith("]"):
                    json_data += "]"
                features = json.loads(json_data)
        except Exception as e:
            if "{" not in json_data:
                raise RuntimeError("results.json file is empty or does not contain valid JSON data.")
            raise RuntimeError("Failed to read results.json file: {}".format(e))

        table = PrettyTable()
        total_passed = total_failed = total_skipped = total_error = total_untested = 0
        for feature in features:
            passed = failed = skipped = error = untested = 0
            feature_file_path = feature["location"].split(":")[0]
            if "features/" in feature_file_path:
                feature_file_path = feature_file_path.split("features/")[1]
            for element in feature.get("elements", []):
                status = element.get("status", "untested")
                if status == "passed":
                    passed += 1
                elif status == "failed":
                    failed += 1
                elif "error" in status:
                    error += 1
                elif status == "skipped":
                    skipped += 1
                else:
                    untested += 1
            total_passed += passed
            total_failed += failed
            total_error += error
            total_untested += untested
            total_skipped += skipped
            table.field_names = ["Feature", "Status", "Scenarios Passed", "Scenarios Failed",
                                 "Scenarios Errored", "Scenarios Untested", "Scenarios Skipped"]
            table.add_row([feature_file_path, feature["status"], passed, failed, error, untested, skipped])
        table.add_row(["Total Scenarios", " ", total_passed, total_failed, total_error, total_untested, total_skipped])
        table.align["Feature"] = "l"
        table.align["Status"] = "c"
        print("\n{}".format(table))


@fixture
def unauthorized_requests(context):
    """ Fixture for unauthorized request to endpoints (not a valid auth cookie)."""
    auth_cookie = context.auth_cookie
    context.auth_cookie = {"connect.sid": "invalid_value"}
    yield
    context.auth_cookie = auth_cookie


@fixture
def service_ai_claim(context) -> None:
    """ Fixture for service-ai-claim service."""
    context.base_url = Configuration.SERVICE_AI_CLAIM_BASE_URL


@fixture
def service_ai_claims_analytics(context) -> None:
    """ Fixture for service-ai-claims-analytics service."""
    context.base_url = Configuration.SERVICE_AI_CLAIMS_ANALYTICS_BASE_URL


@fixture
def service_ai_connection_manager(context) -> None:
    """ Fixture for service-ai-connection-manager service."""
    context.base_url = Configuration.SERVICE_AI_CONNECTION_MANAGER_BASE_URL


@fixture
def service_ai_data(context) -> None:
    """ Fixture for service-ai-data service."""
    context.base_url = Configuration.SERVICE_AI_DATA_BASE_URL


@fixture
def service_ai_dify_manager(context) -> None:
    """ Fixture for service-ai-dify-manager service."""
    claim_exist(context)
    context.base_url = Configuration.SERVICE_AI_DIFY_MANAGER_BASE_URL


@fixture
def service_ai_executor(context) -> None:
    """ Fixture for service-ai-executor service."""
    context.base_url = Configuration.SERVICE_AI_EXECUTOR_BASE_URL


@fixture
def service_ai_gateway(context) -> None:
    """ Fixture for service-ai-gateway service."""
    claim_exist(context)
    context.base_url = Configuration.SERVICE_AI_GATEWAY_BASE_URL


@fixture
def service_ai_llm(context) -> None:
    """ Fixture for service-ai-llm service."""
    context.base_url = Configuration.SERVICE_AI_LLM_BASE_URL


@fixture
def service_ai_mcp_server(context) -> None:
    """ Fixture for service-ai-mcp-server service."""
    context.base_url = Configuration.SERVICE_AI_MCP_SERVER_BASE_URL


@fixture
def service_ai_mcp_tools_manager(context) -> None:
    """ Fixture for service-ai-mcp-tools-manager service."""
    context.base_url = Configuration.SERVICE_AI_MCP_TOOLS_MANAGER_BASE_URL


@fixture
def create_organization(context, organization_type="success"):
    """ Fixture to create an organization and delete it in the finally call. """
    service_base_url = context.base_url
    context.base_url = context.env_base_url  # Ensure we are using the main base URL
    try:
        if organization_type == "success":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/create" with "{}" json file in the "organization" '
                                  'directory'.format("create_organization_request_success.json"))
        elif organization_type == "incorrect_host":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/create" with "{}" json file in the "organization" '
                                  'directory'.format("create_organization_request_incorrect_host.json"))
        elif organization_type == "incorrect_port":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/create" with "{}" json file in the "organization" '
                                  'directory'.format("create_organization_request_incorrect_port.json"))
        elif organization_type == "incorrect_user":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/create" with "{}" json file in the "organization" '
                                  'directory'.format("create_organization_request_incorrect_user.json"))
        elif organization_type == "incorrect_password":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/create" with "{}" json file in the "organization" '
                                  'directory'.format("create_organization_request_incorrect_password.json"))
        elif organization_type == "master_database":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/create" with "{}" json file in the "organization" '
                                  'directory'.format("create_organization_request_master_database.json"))
        elif organization_type == "claim_notes_enabled":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/create" with "{}" json file in the "organization" '
                                  'directory'.format("create_organization_request_success_claim_notes_enabled.json"))
        elif organization_type == "claim_notes_disabled":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/create" with "{}" json file in the "organization" '
                                  'directory'.format("create_organization_request_success_claim_notes_disabled.json"))
        else:
            raise NotImplementedError('Step is not implemented for Scenario - {}'.format(organization_type))
        response_json = context.response.json()
        assert "id" in response_json, 'Failed to create an organization'
        context.organization_id = str(response_json.get("id", ""))
        context.organization_name = str(response_json.get("name", ""))
        context.connection_id = str(response_json.get("connection_id", ""))
        context.connection_password = context.payload.get("connection", {}).get("config", {}).get("password", "")
        context.organization_details = context.payload
        context.create_organization_response = response_json
        context.create_organization_status_code = context.response.status_code
        context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response.json()
            if context.organization_id in str(response_json):
                context.base_url = service_base_url  # Restore the original base URL
                yield
                break
            else:
                context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Organization is not created successfully')
    except Exception as err:
        raise err
    finally:
        # Deleting connection first before deleting organization to avoid race conditions
        context.base_url = Configuration.SERVICE_AI_CONNECTION_MANAGER_BASE_URL
        context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'
                              .format(context.connection_id))
        if int(context.response.status_code) != 204:
            logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.connection_id))
        else:
            logging.info("Connection {} is deleted successfully".format(context.connection_id))

        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "DELETE" request to the endpoint "/organizations/{}"'
                              .format(context.organization_id))
        if int(context.response.status_code) != 200:
            logging.warning("Organization id {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.organization_id))
        else:
            logging.info("Organization {} is deleted successfully".format(context.organization_id))

        # Delete stale connection if it still exists
        context.base_url = Configuration.SERVICE_AI_GATEWAY_BASE_URL
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/data/api/v1/data/indices/connections/search" with "{}" json file in the '
                              '"gateway_service" directory'.format("get_stale_connections.json"))
        response_json = context.response.json()
        if "hits" in response_json and response_json["hits"]["total"]["value"] > 0:
            logging.info("Found the stale Connection(s)...")
            for stale_connection in response_json["hits"]["hits"]:
                logging.info("Stale Connection ID: {}".format(stale_connection["_id"]))
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/data/api/v1/data/indices/connections/docs/delete-by-query" with "{}"' \
                                  ' json file in the "gateway_service" directory'
                                  .format("get_stale_connections.json"))
            if int(context.response.status_code) != 200:
                logging.warning("Stale Connection(s) is not deleted successfully. Please delete it manually.")
            else:
                logging.info("Stale Connection(s) is deleted successfully")
        context.base_url = service_base_url  # Restore the original base URL


@fixture
def create_organization_and_update_claim_notes(context, claim_notes_status=False):
    """ Fixture to create an organization, update the claim notes status and delete it in the finally call. """
    service_base_url = context.base_url
    context.base_url = context.env_base_url  # Ensure we are using the main base URL
    try:
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/create" with "{}" json file in the "organization" '
                              'directory'.format("create_organization_request_success.json"))
        response_json = context.response.json()
        assert "id" in response_json, 'Failed to create an organization'
        context.organization_id = str(response_json.get("id", ""))
        context.connection_id = str(response_json.get("connection_id", ""))
        context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response.json()
            if context.organization_id in str(response_json):
                break
            else:
                context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Organization is not created successfully')
        if claim_notes_status:
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/{}/notes" with "{}" json file in the "organization" '
                                  'directory'.format(context.organization_id,
                                                     "enable_claim_notes_request_success.json"))
        else:
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/organizations/{}/notes" with "{}" json file in the "organization" '
                                  'directory'.format(context.organization_id,
                                                     "disable_claim_notes_request_success.json"))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as err:
        raise err
    finally:
        # Deleting connection first before deleting organization to avoid race conditions
        context.base_url = Configuration.SERVICE_AI_CONNECTION_MANAGER_BASE_URL
        context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'
                              .format(context.connection_id))
        if int(context.response.status_code) != 204:
            logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.connection_id))
        else:
            logging.info("Connection {} is deleted successfully".format(context.connection_id))

        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "DELETE" request to the endpoint "/organizations/{}"'
                              .format(context.organization_id))
        if int(context.response.status_code) != 200:
            logging.warning("Organization id {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.organization_id))
        else:
            logging.info("Organization {} is deleted successfully".format(context.organization_id))

        # Delete stale connection if it still exists
        context.base_url = Configuration.SERVICE_AI_GATEWAY_BASE_URL
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/data/api/v1/data/indices/connections/search" with "{}" json file in the '
                              '"gateway_service" directory'.format("get_stale_connections.json"))
        response_json = context.response.json()
        if "hits" in response_json and response_json["hits"]["total"]["value"] > 0:
            logging.info("Found the stale Connection(s)...")
            for stale_connection in response_json["hits"]["hits"]:
                logging.info("Stale Connection ID: {}".format(stale_connection["_id"]))
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/data/api/v1/data/indices/connections/docs/delete-by-query" with "{}"' \
                                  ' json file in the "gateway_service" directory'
                                  .format("get_stale_connections.json"))
            if int(context.response.status_code) != 200:
                logging.warning("Stale Connection(s) is not deleted successfully. Please delete it manually.")
            else:
                logging.info("Stale Connection(s) is deleted successfully")
        context.base_url = service_base_url  # Restore the original base URL


@fixture
def create_and_update_organization_to_enable_claim_notes(context, claim_notes_status=False):
    """ Fixture to create an organization, update the organization details to enable or disable claim notes, and delete it in the finally call. """
    service_base_url = context.base_url
    context.base_url = context.env_base_url  # Ensure we are using the main base URL
    try:
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/organizations/create" with "{}" json file in the "organization" '
                              'directory'.format("create_organization_request_success.json"))
        response_json = context.response.json()
        assert "id" in response_json, 'Failed to create an organization'
        context.organization_id = str(response_json.get("id", ""))
        context.connection_id = str(response_json.get("connection_id", ""))
        context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response.json()
            if context.organization_id in str(response_json):
                break
            else:
                context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Organization is not created successfully')
        if claim_notes_status:
            context.execute_steps('when I send a "PUT" request to the endpoint '
                                  '"/organizations/{}" with "{}" json file in the "organization" '
                                  'directory'.format(context.organization_id,
                                                     "update_organization_request_enable_claim_notes_success.json"))
        else:
            context.execute_steps('when I send a "PUT" request to the endpoint '
                                  '"/organizations/{}" with "{}" json file in the "organization" '
                                  'directory'.format(context.organization_id,
                                                     "update_organization_request_disable_claim_notes_success.json"))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as err:
        raise err
    finally:
        # Deleting connection first before deleting organization to avoid race conditions
        context.base_url = Configuration.SERVICE_AI_CONNECTION_MANAGER_BASE_URL
        context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'
                              .format(context.connection_id))
        if int(context.response.status_code) != 204:
            logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.connection_id))
        else:
            logging.info("Connection {} is deleted successfully".format(context.connection_id))

        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "DELETE" request to the endpoint "/organizations/{}"'
                              .format(context.organization_id))
        if int(context.response.status_code) != 200:
            logging.warning("Organization id {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.organization_id))
        else:
            logging.info("Organization {} is deleted successfully".format(context.organization_id))

        # Delete stale connection if it still exists
        context.base_url = Configuration.SERVICE_AI_GATEWAY_BASE_URL
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/data/api/v1/data/indices/connections/search" with "{}" json file in the '
                              '"gateway_service" directory'.format("get_stale_connections.json"))
        response_json = context.response.json()
        if "hits" in response_json and response_json["hits"]["total"]["value"] > 0:
            logging.info("Found the stale Connection(s)...")
            for stale_connection in response_json["hits"]["hits"]:
                logging.info("Stale Connection ID: {}".format(stale_connection["_id"]))
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/data/api/v1/data/indices/connections/docs/delete-by-query" with "{}"' \
                                  ' json file in the "gateway_service" directory'
                                  .format("get_stale_connections.json"))
            if int(context.response.status_code) != 200:
                logging.warning("Stale Connection(s) is not deleted successfully. Please delete it manually.")
            else:
                logging.info("Stale Connection(s) is deleted successfully")
        context.base_url = service_base_url  # Restore the original base URL


@fixture
def create_user_account(context):
    """ Fixture to create a user account and delete it in the finally call. """
    context.execute_steps('when I send a "GET" request to the endpoint "/users/accounts"')
    existing_emails = [user["email"] for user in context.response.json().get("accounts", [])]
    context.email_address = generate_unique_random_email_address(existing_emails)
    json_data = load_test_data(test_data_dir="users", json_file_name="create_user_request.json")
    json_data["user"]["email"] = json_data["user"]["email"].replace("<email>", context.email_address)
    send_request(context=context, end_point_name="/users/{}".format(context.email_address), json_payload=json_data,
                 http_method="POST")
    context.execute_steps('when I send a "GET" request to the endpoint "/users/accounts"')
    try:
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response.json()
            if context.email_address in str(response_json):
                yield
                break
            else:
                context.execute_steps('when I send a "GET" request to the endpoint "/users/accounts"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('User account is not created successfully')
    except Exception as err:
        raise err
    finally:
        context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'
                              .format(context.email_address))
        if int(context.response.status_code) != 200:
            logging.warning("User account {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.email_address))
        else:
            logging.info("User account {} is deleted successfully".format(context.email_address))


@fixture
def create_multiple_user_accounts(context, number_of_users=3):
    """ Fixture to create multiple user accounts and delete them in the finally call. """
    context.execute_steps('when I send a "GET" request to the endpoint "/users/accounts"')
    existing_emails = [user["email"] for user in context.response.json().get("accounts", [])]
    context.email_addresses = []
    for _ in range(number_of_users):
        email_address = generate_unique_random_email_address(existing_emails)
        context.email_addresses.append(email_address)
    for email_address in context.email_addresses:
        json_data = load_test_data(test_data_dir="users", json_file_name="create_user_request.json")
        json_data["user"]["email"] = json_data["user"]["email"].replace("<email>", email_address)
        send_request(context=context, end_point_name="/users/{}".format(email_address), json_payload=json_data,
                     http_method="POST")
    context.execute_steps('when I send a "GET" request to the endpoint "/users/accounts"')
    try:
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response.json()
            email_addresses_present = 0
            for email_address in context.email_addresses:
                if email_address in str(response_json):
                    email_addresses_present += 1
            if email_addresses_present == len(context.email_addresses):
                yield
                break
            else:
                context.execute_steps('when I send a "GET" request to the endpoint "/users/accounts"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('User account is not created successfully')
    except Exception as err:
        raise err
    finally:
        for email_address in context.email_addresses:
            context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'
                                  .format(email_address))
            if int(context.response.status_code) != 200:
                logging.warning("User account {} is not deleted successfully. It may have already deleted by the "
                                "scenario. If that is not the case, please delete it manually."
                                .format(email_address))
            else:
                logging.info("User account {} is deleted successfully".format(email_address))


@fixture
def security_configuration(context, active_domain=False):
    """ Fixture to add security configurations for IP and domain and delete those in the finally call. """
    if not active_domain:
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/security/config" with "{}" json file in the "security_configuration" '
                              'directory'.format("add_security_configurations_request_success.json"))
    else:
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/security/config" with "{}" json file in the "security_configuration" '
                              'directory'.format("add_security_configurations_request_active_domain_success.json"))
    context.security_configurations = context.payload
    context.execute_steps('when I send a "GET" request to the endpoint "/security/config"')
    try:
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response.json()
            if ((sorted(context.security_configurations["config"]["domainSettings"]["domains"],
                        key=operator.itemgetter('createdAt')) ==
                 sorted(response_json["properties"]["domainSettings"]["domains"],
                        key=operator.itemgetter('createdAt'))) and
                    (sorted(context.security_configurations["config"]["ipSettings"]["ips"],
                            key=operator.itemgetter('createdAt'))) ==
                    sorted(response_json["properties"]["ipSettings"]["ips"], key=operator.itemgetter('createdAt'))):
                yield
                break
            else:
                context.execute_steps('when I send a "GET" request to the endpoint "/security/config"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Security configurations are not updated successfully')
    except Exception as err:
        raise err
    finally:
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/security/config" with "{}" json file in the "security_configuration" '
                              'directory'.format("delete_security_configurations_request_success.json"))
        if int(context.response.status_code) != 200:
            logging.warning("Security configurations are not deleted successfully. Please delete it manually.")
        context.execute_steps('when I send a "GET" request to the endpoint "/security/config"')
        response_json = context.response.json()
        if len(response_json["properties"]["domainSettings"]["domains"]) or len(
                response_json["properties"]["ipSettings"]["ips"]):
            logging.warning("Security configurations are not deleted successfully. Please delete it manually.")


@fixture
def create_connection_backend(context):
    """ Fixture to create an EHR connection using backend API and delete it in the finally call. """
    context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                          'in the "connection_manager_service" directory'
                          .format("post_connections_request_success.json"))
    context.connection_id = context.response.json().get("id")
    try:
        yield
    finally:
        context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'
                              .format(context.connection_id))
        if int(context.response.status_code) != 204:
            logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.connection_id))
        else:
            logging.info("Connection {} is deleted successfully".format(context.connection_id))


@fixture
def create_multiple_connections_backend(context, number_of_connections=1):
    """ Fixture to create multiple EHR connections using backend API and delete those in the finally call. """
    context.connection_ids = []
    for _ in range(number_of_connections):
        context.execute_steps('when I send a "POST" request to the endpoint "/api/v1/connections" with "{}" json file '
                              'in the "connection_manager_service" directory'
                              .format("post_connections_request_success.json"))
        context.connection_ids.append(context.response.json().get("id"))
    try:
        yield
    finally:
        for connection_id in context.connection_ids:
            context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/connections/{}"'
                                  .format(connection_id))
            if int(context.response.status_code) != 204:
                logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                                "scenario. If that is not the case, please delete it manually."
                                .format(connection_id))
            else:
                logging.info("Connection {} is deleted successfully".format(connection_id))


@fixture
def create_connection_with_gateway(context):
    """ Fixture to create a connection using Gateway service's backend endpoint and delete it in the finally call. """
    context.execute_steps('when I send a "POST" request to the endpoint "/connection-manager/api/v1/connections" '
                          'with "{}" json file in the "connection_manager_service" directory'
                          .format("post_connections_request_success.json"))
    context.connection_id = context.response.json().get("id")
    try:
        yield
    finally:
        context.execute_steps('when I send a "DELETE" request to the endpoint '
                              '"/connection-manager/api/v1/connections/{}"'.format(context.connection_id))
        if int(context.response.status_code) != 204:
            logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.connection_id))
        else:
            logging.info("Connection {} is deleted successfully".format(context.connection_id))


@fixture
def create_errored_connection_incorrect_password_with_gateway(context):
    """ Fixture to create a connection with incorrect password using Gateway service's backend endpoint and delete it in the finally call. """
    context.execute_steps('when I send a "POST" request to the endpoint "/connection-manager/api/v1/connections" with '
                          '"{}" json file in the "connection_manager_service" directory'
                          .format("post_connections_request_incorrect_password.json"))
    context.connection_id = context.response.json().get("id")
    try:
        yield
    finally:
        context.execute_steps('when I send a "DELETE" request to the endpoint '
                              '"/connection-manager/api/v1/connections/{}"'.format(context.connection_id))
        if int(context.response.status_code) != 204:
            logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.connection_id))
        else:
            logging.info("Connection {} is deleted successfully".format(context.connection_id))


@fixture
def update_default_role_for_microsoft_login(context, role):
    """ Fixture to update the default role for the Microsoft login and reset it in the finally call. """
    service_base_url = context.base_url
    context.base_url = context.env_base_url  # Ensure we are using the main base URL
    context.execute_steps('when I send a "GET" request to the endpoint "/auth/microsoft"')
    default_role = context.response.json().get("default_role_id", "role_contributor")
    json_data = {"default_role_id": role}
    send_request(context=context, end_point_name="/auth/microsoft",
                 json_payload=json_data, http_method="PUT")
    try:
        context.base_url = service_base_url  # Restore the original base URL
        yield
    finally:
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        json_data = {"default_role_id": default_role}
        send_request(context=context, end_point_name="/auth/microsoft",
                     json_payload=json_data, http_method="PUT")
        if int(context.response.status_code) != 200:
            logging.warning("Default role foe Microsoft login is not reset. Please reset in manually to {} role"
                            .format(default_role))
        else:
            logging.info("Default role for Microsoft login is reset to {} role".format(default_role))
        context.base_url = service_base_url  # Restore the original base URL


@fixture
def get_default_authentication_configurations_for_microsoft_login(context):
    """ Fixture to get the default authentication configurations for the Microsoft login. """
    service_base_url = context.base_url
    context.base_url = context.env_base_url  # Ensure we are using the main base URL
    context.execute_steps('when I send a "GET" request to the endpoint "/auth/microsoft"')
    context.default_auth_config_microsoft = context.response.json()
    context.base_url = service_base_url  # Restore the original base URL
    yield


@fixture
def delayed_assertion(context):
    """ Fixture to raise all assertion errors at the end of scenario. """
    context.failures = []
    yield
    if context.failures:
        assertion_messages = "\n".join(context.failures)
        raise AssertionError("The scenario is failed with errors: \n{}".format(assertion_messages))


def before_tag(context, tag):
    if "create_organization" in tag:
        use_fixture(create_organization, context, "success")
    if "delayed_assertion" in tag:
        use_fixture(delayed_assertion, context)
    if "create_user_account" in tag:
        use_fixture(create_user_account, context)
    if "security_configuration" in tag:
        use_fixture(security_configuration, context)
    if "active_domain_security_configuration" in tag:
        use_fixture(security_configuration, context, active_domain=True)
    if "create_multiple_user_accounts" in tag:
        use_fixture(create_multiple_user_accounts, context, number_of_users=3)
    if "create_connection_backend" in tag:
        use_fixture(create_connection_backend, context)
    if "create_multiple_connections_backend" in tag:
        use_fixture(create_multiple_connections_backend, context, number_of_connections=22)
    if "create_connection_with_gateway" in tag:
        use_fixture(create_connection_with_gateway, context)
    if "create_errored_connection_organization_incorrect_host" in tag:
        use_fixture(create_organization, context, "incorrect_host")
    if "create_errored_connection_organization_incorrect_port" in tag:
        use_fixture(create_organization, context, "incorrect_port")
    if "create_errored_connection_organization_incorrect_user" in tag:
        use_fixture(create_organization, context, "incorrect_user")
    if "create_errored_connection_organization_incorrect_password" in tag:
        use_fixture(create_organization, context, "incorrect_password")
    if "create_errored_connection_organization_master_database" in tag:
        use_fixture(create_organization, context, "master_database")
    if "create_claim_notes_enabled_organization" in tag:
        use_fixture(create_organization, context, "claim_notes_enabled")
    if "create_claim_notes_disabled_organization" in tag:
        use_fixture(create_organization, context, "claim_notes_disabled")
    if "create_errored_connection_incorrect_password_with_gateway" in tag:
        use_fixture(create_errored_connection_incorrect_password_with_gateway, context)
    if "add_organization_and_enable_claim_notes" in tag:
        use_fixture(create_organization_and_update_claim_notes, context, claim_notes_status=True)
    if "add_organization_and_disable_claim_notes" in tag:
        use_fixture(create_organization_and_update_claim_notes, context, claim_notes_status=False)
    if "update_organization_to_enable_claim_notes" in tag:
        use_fixture(create_and_update_organization_to_enable_claim_notes, context, claim_notes_status=True)
    if "update_organization_to_disable_claim_notes" in tag:
        use_fixture(create_and_update_organization_to_enable_claim_notes, context, claim_notes_status=False)
    if "set_default_role_for_microsoft_login_to_admin" in tag:
        use_fixture(update_default_role_for_microsoft_login, context, role="role_admin")
    if "set_default_role_for_microsoft_login_to_contributor" in tag:
        use_fixture(update_default_role_for_microsoft_login, context, role="role_contributor")
    if "set_default_role_for_microsoft_login_to_viewer" in tag:
        use_fixture(update_default_role_for_microsoft_login, context, role="role_viewer")
    if "set_default_role_for_microsoft_login_to_no_access" in tag:
        use_fixture(update_default_role_for_microsoft_login, context, role="role_no_access")
    if "get_default_authentication_configurations_for_microsoft_login" in tag:
        use_fixture(get_default_authentication_configurations_for_microsoft_login, context)


def before_feature(context, feature) -> None:
    """ Map feature tags to fixture tags. """
    context.global_variables = {}
    if feature.tags:
        if "unauthorized.requests" in feature.tags:
            use_fixture(unauthorized_requests, context)
        elif "ai.claim.service" in feature.tags:
            use_fixture(service_ai_claim, context)
        elif "service.ai.claims.analytics" in feature.tags:
            use_fixture(service_ai_claims_analytics, context)
        elif "service.ai.connection.manager" in feature.tags:
            use_fixture(service_ai_connection_manager, context)
        elif "service.ai.data" in feature.tags:
            use_fixture(service_ai_data, context)
        elif "service.ai.dify.manager" in feature.tags:
            use_fixture(service_ai_dify_manager, context)
        elif "service.ai.executor" in feature.tags:
            use_fixture(service_ai_executor, context)
        elif "service.ai.gateway" in feature.tags:
            use_fixture(service_ai_gateway, context)
        elif "service.ai.llm" in feature.tags:
            use_fixture(service_ai_llm, context)
        elif "service.ai.mcp.server" in feature.tags:
            use_fixture(service_ai_mcp_server, context)
        elif "service.ai.mcp.tools.manager" in feature.tags:
            use_fixture(service_ai_mcp_tools_manager, context)
