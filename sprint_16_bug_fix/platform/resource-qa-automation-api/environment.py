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
import logging
import operator
import time

from behave import fixture, use_fixture

from config.config import get_environment_config, configure_logger
from constants import APIRetry
from constants import Configuration
from helpers.api_requests import send_request
from helpers.email_address_generator import generate_unique_random_email_address
from helpers.json_utility import load_test_data
from helpers.login_scripts import login_and_get_sid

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


@fixture
def unauthorized_requests(context):
    """ Fixture for unauthorized request to endpoints (not a valid auth cookie)."""
    auth_cookie = context.auth_cookie
    context.auth_cookie = {"connect.sid": "invalid_value"}
    yield
    context.auth_cookie = auth_cookie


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
def service_ai_executor(context) -> None:
    """ Fixture for service-ai-executor service."""
    context.base_url = Configuration.SERVICE_AI_EXECUTOR_BASE_URL


@fixture
def service_ai_gateway(context) -> None:
    """ Fixture for service-ai-gateway service."""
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
def service_ai_workflow(context) -> None:
    """ Fixture for service-ai-workflow service."""
    context.base_url = Configuration.SERVICE_AI_WORKFLOW_BASE_URL


@fixture
def create_organization(context):
    """ Fixture to create an organization and delete it in the finally call. """
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/organizations/create" with "{}" json file in the "organization" '
                          'directory'.format("create_organization_request_success.json"))
    response_json = context.response.json()
    assert "id" in response_json, 'Failed to create an organization'
    context.organization_id = str(response_json.get("id", ""))
    context.organization_name = str(response_json.get("name", ""))
    context.connection_id = str(response_json.get("connection_id", ""))
    context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all"')
    try:
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response.json()
            if context.organization_id in str(response_json):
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
        context.execute_steps('when I send a "DELETE" request to the endpoint "/organizations/{}"'
                              .format(context.organization_id))
        if int(context.response.status_code) != 200:
            logging.warning("Organization id {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.organization_id))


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
    """ Fixture to create a connection using backend API and delete it in the finally call. """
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
        use_fixture(create_organization, context)
    if "delayed_assertion" in tag:
        use_fixture(delayed_assertion, context)
    if "create_user_account" in tag:
        use_fixture(create_user_account, context)
    if "security_configuration" in tag:
        use_fixture(security_configuration, context)
    if "security_configuration_active_domain" in tag:
        use_fixture(security_configuration, context, active_domain=True)
    if "create_multiple_user_accounts" in tag:
        use_fixture(create_multiple_user_accounts, context, number_of_users=3)
    if "create_connection_backend" in tag:
        use_fixture(create_connection_backend, context)


def before_feature(context, feature) -> None:
    """ Map feature tags to fixture tags. """
    context.global_variables = {}
    if feature.tags:
        if "unauthorized.requests" in feature.tags:
            use_fixture(unauthorized_requests, context)
        elif "service.ai.claims.analytics" in feature.tags:
            use_fixture(service_ai_claims_analytics, context)
        elif "service.ai.connection.manager" in feature.tags:
            use_fixture(service_ai_connection_manager, context)
        elif "service.ai.data" in feature.tags:
            use_fixture(service_ai_data, context)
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
        elif "service.ai.workflow" in feature.tags:
            use_fixture(service_ai_workflow, context)
