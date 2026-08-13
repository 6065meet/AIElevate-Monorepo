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
import base64
import json
import logging
import operator
import os
import time
import warnings
from datetime import datetime, timedelta, timezone

import requests
from behave import fixture, use_fixture
from behave.contrib.scenario_autoretry import patch_scenario_with_autoretry
from prettytable import PrettyTable
from urllib3.exceptions import InsecureRequestWarning

# Older Behave versions do not expose ContextMaskWarning from behave.runner.
try:
    from behave.runner import ContextMaskWarning
except ImportError:
    ContextMaskWarning = None

from config.config import get_environment_config, configure_logger
from constants import APIRetry
from constants import Configuration
from helpers.api_requests import send_request
from helpers.email_address_generator import generate_unique_random_email_address
from helpers.json_utility import load_test_data
from helpers.login_scripts import internal_login_and_get_sid
from helpers.random_string import generate_random_string
from helpers.users import get_users_from_list_response

configure_logger()
warnings.filterwarnings("ignore", category=InsecureRequestWarning)
if ContextMaskWarning:
    warnings.filterwarnings("ignore", category=ContextMaskWarning)


def _get_userdata_config(context, key, default=None):
    """ Get value of configuration from behave.ini -> behave.userdata """
    user_data = context.config.userdata.get(key, default)
    if str(user_data).lower() == "yes":
        user_data = True
    if str(user_data).lower() == "no":
        user_data = False
    return user_data


def _try_cleanup_request(context, end_point_name, http_method="GET", json_payload=None, expected_status_codes=None):
    """
    Keep fixture teardown best-effort when local runners cannot reach in-cluster services.

    Local Docker executions target public app URLs for the scenario but still use
    Kubernetes service DNS for some cleanup endpoints. Those DNS names are not
    resolvable from the local runner, so cleanup connectivity must not convert a
    passed scenario into a Behave cleanup error.
    """
    try:
        send_request(context=context, end_point_name=end_point_name, http_method=http_method,
                     json_payload=json_payload)
    except requests.RequestException:
        context.response_json = {}
        logging.warning("Cleanup request %s %s was skipped because %s is unreachable from this runner",
                        http_method, end_point_name, context.base_url)
        return False

    if expected_status_codes and int(context.response.status_code) not in expected_status_codes:
        logging.warning("Cleanup request %s %s returned %s instead of %s",
                        http_method, end_point_name, context.response.status_code, expected_status_codes)
        return False
    return True


def before_all(context):
    """Initialize the context before all tests run."""
    context.environment_url = _get_userdata_config(context, "app_url",
                                                   "https://app.test-env.eng.ailevate.com").strip("/")
    context.namespace = _get_userdata_config(context, "namespace", "ai")
    context.domain_name = _get_userdata_config(context, "user_account_domain", "ailevate.com").lower()
    context.service_ai_claim_base_url = (Configuration.SERVICE_AI_CLAIM_BASE_URL
                                         .format(namespace=context.namespace))
    context.service_ai_connection_manager_base_url = (Configuration.SERVICE_AI_CONNECTION_MANAGER_BASE_URL
                                                      .format(namespace=context.namespace))
    context.service_ai_data_base_url = (Configuration.SERVICE_AI_DATA_BASE_URL
                                        .format(namespace=context.namespace))
    context.service_ai_executor_base_url = (Configuration.SERVICE_AI_EXECUTOR_BASE_URL
                                            .format(namespace=context.namespace))
    context.service_ai_gateway_base_url = (Configuration.SERVICE_AI_GATEWAY_BASE_URL
                                           .format(namespace=context.namespace))
    context.service_ai_llm_base_url = (Configuration.SERVICE_AI_LLM_BASE_URL
                                       .format(namespace=context.namespace))
    context.service_ai_mcp_server_base_url = (Configuration.SERVICE_AI_MCP_SERVER_BASE_URL
                                              .format(namespace=context.namespace))
    context.service_ai_mcp_tools_manager_base_url = (Configuration.SERVICE_AI_MCP_TOOLS_MANAGER_BASE_URL
                                                     .format(namespace=context.namespace))
    context.service_ai_workflow_base_url = (Configuration.SERVICE_AI_WORKFLOW_BASE_URL
                                            .format(namespace=context.namespace))
    context.ehr_connection_host = _get_userdata_config(context, "ehr_connection_host", "")
    context.ehr_connection_port = int(_get_userdata_config(context, "ehr_connection_port", 0))
    context.ehr_connection_database = _get_userdata_config(context, "ehr_connection_database", "")
    context.ehr_connection_username = _get_userdata_config(context, "ehr_connection_username", "")
    ehr_connection_password = _get_userdata_config(context, "ehr_connection_password", "")
    context.ehr_connection_backend_password = ehr_connection_password
    api_suffix = _get_userdata_config(context, "api_suffix", "api").strip("/")
    if ehr_connection_password:
        ehr_connection_password = base64.b64encode(ehr_connection_password.encode('utf-8')).decode()
    context.ehr_connection_password = ehr_connection_password
    context.smb_connection_host = _get_userdata_config(context, "smb_connection_host", "")
    context.smb_connection_port = int(_get_userdata_config(context, "smb_connection_port", ""))
    context.smb_connection_user = _get_userdata_config(context, "smb_connection_user", "")
    context.smb_connection_share = _get_userdata_config(context, "smb_connection_share", "")
    smb_connection_password = _get_userdata_config(context, "smb_connection_password", "")
    context.smb_connection_backend_password = smb_connection_password
    if smb_connection_password:
        smb_connection_password = base64.b64encode(smb_connection_password.encode('utf-8')).decode()
    context.smb_connection_password = smb_connection_password
    context.api_connection_base_url = _get_userdata_config(context, "api_connection_base_url", "")
    context.api_connection_client_id = _get_userdata_config(context, "api_connection_client_id", "")
    context.api_connection_secret = _get_userdata_config(context, "api_connection_secret", "")
    context.api_connection_url = context.api_connection_base_url.strip("/") + "/v1/195900"
    context.api_connection_token_url = context.api_connection_base_url.strip("/") + "/oauth2/v1/token"
    build_id = _get_userdata_config(context, "build_id", "0")
    context.build_id = "build{}".format(str(build_id))
    env_config = get_environment_config(context.environment_url, api_suffix)
    app_url, base_url = env_config["app_url"], env_config["base_url"]
    context.app_url = app_url
    context.base_url = base_url
    context.env_base_url = base_url
    login_start = _get_userdata_config(context, "login_start", "/api/auth/openid")
    internal_login_start = _get_userdata_config(context, "internal_login_start", "/internal-login")
    context.login_start = login_start
    context.internal_login_start = internal_login_start
    context.headless = _get_userdata_config(context, "headless", True)
    context.ignore_tls = _get_userdata_config(context, "ignore_tls", False)

    # Create internal User Account to get the connect.sid for subsequent requests
    context.login_user_email = generate_unique_random_email_address(context, [], internal=True,
                                                                    new_domain_name=None)
    json_data = load_test_data(test_data_dir="users", json_file_name="create_user_request_success.json")
    json_data["user"]["roles"] = ["role_admin"]
    json_data["user"]["email"] = context.login_user_email
    for _ in range(APIRetry.MAX_RETRIES):
        context.response = requests.post(context.base_url + "/internal/users", verify=False, json=json_data)
        if int(context.response.status_code) == 200:
            logging.info("Internal user account {} is created successfully".format(context.login_user_email))
            break
        else:
            logging.warning('Failed to create internal user account {}. Response code: {}'
                            .format(context.login_user_email, context.response.status_code))
        time.sleep(APIRetry.RETRY_DELAY)
    else:
        raise AssertionError('Internal user account {} is not created successfully after retrying {} '
                             'times with delay of {} seconds'
                             .format(context.login_user_email, APIRetry.MAX_RETRIES, APIRetry.RETRY_DELAY))

    # Get connect.sid
    try:
        sid_value = internal_login_and_get_sid(context, context.login_user_email)
    except Exception as login_error:
        raise RuntimeError("Login failed: {}".format(login_error))

    # Save connect.sid in Behave's context
    assert sid_value, "Failed to retrieve connect.sid for the internal User Account."
    context.auth_cookie = {"connect.sid": sid_value}

    # Set Default role to Administrator, enable Signup, enable activation new User Account for the Microsoft login
    json_data = {"active": True, "default_role_id": "role_admin", "signup_enabled": True, "activate_new_account": True,
                 "auto_login": False}
    send_request(context=context, end_point_name="/auth/microsoft", http_method="PUT", json_payload=json_data)
    if int(context.response.status_code) != 200:
        raise RuntimeError("Failed to set Default role to Administrator for the Microsoft Login. Response code : {}"
                           .format(context.response.status_code))
    else:
        logging.info("Default role is set to Administrator, Signup is enabled, "
                     "activation new User Account is enabled for the Microsoft Login successfully.")

    # Set Default role to Administrator, enable Signup, enable activation new User Account for the Email Login
    json_data = {"active": True, "default_role_id": "role_admin", "signup_enabled": True, "activate_new_account": True}
    send_request(context=context, end_point_name="/auth/email", http_method="PUT", json_payload=json_data)
    if int(context.response.status_code) != 200:
        raise RuntimeError("Failed to set Default role to Administrator for the Email Login. Response code : {}"
                           .format(context.response.status_code))
    else:
        logging.info("Default role is set to Administrator, Signup is enabled, "
                     "activation new User Account is enabled for the Email Login successfully.")

    # Claims are being pulled in the Stable, Beta and Intensive pipelines
    non_stable_pipeline_list = ["@sanity"]
    if str(context.config.tags) and not any(tag.lower() in context.config.tags for tag in non_stable_pipeline_list):
        # Set sweep interval to 3 hours
        service_base_url = context.base_url
        context.base_url = context.service_ai_executor_base_url
        json_data = {"sweep_interval_minutes": 180}
        try:
            send_request(context=context, end_point_name="/api/v1/executor/denied_claims/controls",
                         http_method="PATCH", json_payload=json_data)
        except Exception as err:
            raise RuntimeError("Failed to execute the PATCH /api/v1/executor/denied_claims/controls "
                               "endpoint to set sweep interval. Error: {}".format(err))
        finally:
            context.base_url = service_base_url  # Restore the original base URL
        if context.response.status_code != 200:
            raise RuntimeError("Failed to execute the PATCH "
                               "/api/v1/executor/denied_claims/controls endpoint. "
                               "Response code : {}".format(context.response.status_code))
        else:
            logging.info("The PATCH /api/v1/executor/denied_claims/controls endpoint "
                         "is called successfully.")

        # Fetch Plans for the Claims processing
        service_base_url = context.base_url
        context.base_url = context.service_ai_gateway_base_url
        try:
            json_data = {"fetch_limit": 5}
            try:
                send_request(context=context, end_point_name="/workflow/api/v1/workflows/compute/build_corpus",
                             http_method="POST", json_payload=json_data)
            except Exception as err:
                raise RuntimeError("Failed to execute the POST "
                                   "/workflow/api/v1/workflows/compute/build_corpus endpoint. Error: {}".format(err))
            if int(context.response.status_code) not in [200, 409]:
                raise RuntimeError("Failed to execute the POST "
                                   "/workflow/api/v1/workflows/compute/build_corpus endpoint. "
                                   "Response code : {}".format(context.response.status_code))
            else:
                logging.info("The POST /workflow/api/v1/workflows/compute/build_corpus endpoint "
                             "is called successfully.")
            response_json = context.response_json
            if ("answer" in response_json and response_json["answer"] and
                    "execution_id" in str(response_json["answer"])):
                context.build_corpus_execution_id = json.loads(context.response_json["answer"])["execution_id"]
            else:
                raise RuntimeError("Failed to get execution ID from the response of the "
                                   "POST /workflow/api/v1/workflows/compute/build_corpus endpoint. Response : {}"
                                   .format(context.response.text))
            logging.info("Build Corpus Execution ID {} is fetched successfully from the response of "
                         "the POST /workflow/api/v1/workflows/compute/build_corpus endpoint."
                         .format(context.build_corpus_execution_id))
            # Wait until execution for build corpus process is completed.
            for _ in range(APIRetry.MAX_ES_RETRIES):
                send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/docs/{}"
                             .format(context.build_corpus_execution_id),
                             http_method="GET", json_payload=json_data)
                response_json = context.response_json
                assert int(context.response.status_code) == 200, \
                    ("Failed to get execution details by using the GET /data/api/v1/data/indices/executions/docs/{} "
                     "endpoint. Response status code : {}"
                     .format(context.build_corpus_execution_id, context.response.status_code))
                assert response_json.get("properties"), \
                    ("Execution properties are not found or are empty in the response of the "
                     "GET /data/api/v1/data/indices/executions/docs/{} endpoint for valid execution ID."
                     .format(context.build_corpus_execution_id))
                assert "status" in response_json["properties"], \
                    ("Execution status is not found in the response of the "
                     "GET /data/api/v1/data/indices/executions/docs/{} endpoint for valid execution ID."
                     .format(context.build_corpus_execution_id))
                if response_json["properties"].get("status").lower() in ("success", "failed"):
                    logging.info("Build Corpus Execution with ID {} is completed successfully."
                                 .format(context.build_corpus_execution_id))
                    break
                else:
                    time.sleep(APIRetry.MID_RETRY_DELAY)
            else:
                raise AssertionError("Build Corpus Execution with ID {} is not completed."
                                     .format(context.build_corpus_execution_id))

            # Execute ICD-10 collection process for the current year.
            current_year = datetime.now(timezone.utc).strftime("%Y")
            json_data = {"fiscal_year": current_year, "force_refresh": False}
            try:
                send_request(context=context, end_point_name="/workflow/api/v1/workflows/compute/icd10_collection",
                             http_method="POST", json_payload=json_data)
            except Exception as err:
                raise RuntimeError("Failed to execute the POST "
                                   "/workflow/api/v1/workflows/compute/icd10_collection endpoint. "
                                   "Error: {}".format(err))
            if int(context.response.status_code) not in [200, 409]:
                raise RuntimeError("Failed to execute the POST "
                                   "/workflow/api/v1/workflows/compute/icd10_collection endpoint. "
                                   "Response code : {}".format(context.response.status_code))
            else:
                logging.info("The POST /workflow/api/v1/workflows/compute/icd10_collection endpoint "
                             "is called successfully.")
            response_json = context.response_json
            if ("answer" in response_json and response_json["answer"] and
                    "execution_id" in str(response_json["answer"])):
                context.icd_execution_id = json.loads(context.response_json["answer"])["execution_id"]
            else:
                raise RuntimeError("Failed to get execution ID from the response of the "
                                   "POST /workflow/api/v1/workflows/compute/icd10_collection endpoint. "
                                   "Response : {}".format(context.response.text))
            logging.info("ICD10 Collection Execution ID {} is fetched successfully from the response of "
                         "the POST /workflow/api/v1/workflows/compute/icd10_collection endpoint."
                         .format(context.icd_execution_id))
            # Wait until execution for ICD-10 process is completed.
            for _ in range(APIRetry.MAX_ES_RETRIES):
                send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/docs/{}"
                             .format(context.icd_execution_id),
                             http_method="GET", json_payload=json_data)
                response_json = context.response_json
                assert int(context.response.status_code) == 200, \
                    ("Failed to get execution details by using the GET /data/api/v1/data/indices/executions/docs/{} "
                     "endpoint. Response status code : {}"
                     .format(context.icd_execution_id, context.response.status_code))
                assert response_json.get("properties"), \
                    ("Execution properties are not found or are empty in the response of the "
                     "GET /data/api/v1/data/indices/executions/docs/{} endpoint for valid execution ID."
                     .format(context.icd_execution_id))
                assert "status" in response_json["properties"], \
                    ("Execution status is not found in the response of the "
                     "GET /data/api/v1/data/indices/executions/docs/{} endpoint for valid execution ID."
                     .format(context.icd_execution_id))
                if response_json["properties"].get("status").lower() in ("success", "failed"):
                    logging.info("ICD10 Execution with ID {} is completed successfully."
                                 .format(context.icd_execution_id))
                    break
                else:
                    time.sleep(APIRetry.MID_RETRY_DELAY)
            else:
                raise AssertionError("ICD10 Execution with ID {} is not completed."
                                     .format(context.icd_execution_id))

            # Execute CMS collection process.
            json_data = {"state_ids": ["NY"], "force_refresh": False}
            try:
                send_request(context=context,
                             end_point_name="/workflow/api/v1/workflows/compute/cms_coverage_collection",
                             http_method="POST", json_payload=json_data)
            except Exception as err:
                raise RuntimeError("Failed to execute the POST "
                                   "/workflow/api/v1/workflows/compute/cms_coverage_collection endpoint. "
                                   "Error: {}".format(err))
            if int(context.response.status_code) not in [200, 409]:
                raise RuntimeError("Failed to execute the POST "
                                   "/workflow/api/v1/workflows/compute/cms_coverage_collection endpoint. "
                                   "Response code : {}".format(context.response.status_code))
            else:
                logging.info("The POST /workflow/api/v1/workflows/compute/cms_coverage_collection endpoint "
                             "is called successfully.")
            response_json = context.response_json
            if ("answer" in response_json and response_json["answer"] and
                    "execution_id" in str(response_json["answer"])):
                context.cms_coverage_execution_id = json.loads(context.response_json["answer"])["execution_id"]
            else:
                raise RuntimeError("Failed to get execution ID from the response of the "
                                   "POST /workflow/api/v1/workflows/compute/cms_coverage_collection endpoint. "
                                   "Response : {}".format(context.response.text))
            logging.info("CMS Coverage Execution ID {} is fetched successfully from the response of "
                         "the POST /workflow/api/v1/workflows/compute/cms_coverage_collection endpoint."
                         .format(context.cms_coverage_execution_id))
            # Wait until execution for CMS collection process is completed.
            for _ in range(APIRetry.MAX_ES_RETRIES):
                send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/docs/{}"
                             .format(context.cms_coverage_execution_id),
                             http_method="GET", json_payload=json_data)
                response_json = context.response_json
                assert int(context.response.status_code) == 200, \
                    ("Failed to get execution details by using the GET /data/api/v1/data/indices/executions/docs/{} "
                     "endpoint. Response status code : {}"
                     .format(context.cms_coverage_execution_id, context.response.status_code))
                assert response_json.get("properties"), \
                    ("Execution properties are not found or are empty in the response of the "
                     "GET /data/api/v1/data/indices/executions/docs/{} endpoint for valid execution ID."
                     .format(context.cms_coverage_execution_id))
                assert "status" in response_json["properties"], \
                    ("Execution status is not found in the response of the "
                     "GET /data/api/v1/data/indices/executions/docs/{} endpoint for valid execution ID."
                     .format(context.cms_coverage_execution_id))
                if response_json["properties"].get("status").lower() in ("success", "failed"):
                    logging.info("CMS Coverage Execution with ID {} is completed successfully."
                                 .format(context.cms_coverage_execution_id))
                    break
                else:
                    time.sleep(APIRetry.MID_RETRY_DELAY)
            else:
                raise AssertionError("CMS Coverage Execution with ID {} is not completed."
                                     .format(context.cms_coverage_execution_id))
        except Exception as before_hook_error:
            raise RuntimeError("Failed to execute backend processes/pipelines. Error: {}".format(before_hook_error))

        logging.info("Backend processes/pipelines are executed successfully.")
        context.base_url = service_base_url  # Restore the original base URL


def after_scenario(context, scenario):
    if scenario.status == "failed":
        response_text = "", ""
        if context.response.text:
            response_text = (str(context.response.text).replace(context.ehr_connection_password, "*****")
                             .replace(context.ehr_connection_backend_password, "**********")
                             .replace(context.smb_connection_password, "******")
                             .replace(context.smb_connection_backend_password, "************")
                             .replace(context.api_connection_secret, "**************"))
        logging.warning("Response code: {}\n Response Text: {}"
                        .format(context.response.status_code, response_text))


def after_all(context):
    """  Cleanup after all tests have run. """
    context.base_url = context.env_base_url  # Ensure we are using the main base URL
    if hasattr(context, "login_user_email"):
        json_data = load_test_data(test_data_dir="users", json_file_name="delete_internal_user_request.json")
        json_data["email"] = context.login_user_email
        send_request(context=context, end_point_name="/internal/users", http_method="DELETE", json_payload=json_data)
        if int(context.response.status_code) != 200:
            logging.warning("Internal user account {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.login_user_email))
        else:
            logging.info("Internal user account {} is deleted successfully".format(context.login_user_email))
    # Generate results table
    if os.path.exists("results.json"):
        json_data = None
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
            scenario_list = []
            for element in feature.get("elements", []):
                scenario_name = element.get("name", "Unnamed Scenario")
                status = element.get("status", "untested")
                if scenario_name not in scenario_list:
                    scenario_list.append(scenario_name)
                else:
                    if status != "passed":
                        continue  # Do not count the scenario again(by retry logic) if it has already been counted once, and not passed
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
    context.base_url = context.service_ai_claim_base_url


@fixture
def service_ai_connection_manager(context) -> None:
    """ Fixture for service-ai-connection-manager service."""
    context.base_url = context.service_ai_connection_manager_base_url


@fixture
def service_ai_data(context) -> None:
    """ Fixture for service-ai-data service."""
    context.base_url = context.service_ai_data_base_url


@fixture
def service_ai_executor(context) -> None:
    """ Fixture for service-ai-executor service."""
    context.base_url = context.service_ai_executor_base_url


@fixture
def service_ai_gateway(context) -> None:
    """ Fixture for service-ai-gateway service."""
    context.base_url = context.service_ai_gateway_base_url


@fixture
def service_ai_llm(context) -> None:
    """ Fixture for service-ai-llm service."""
    context.base_url = context.service_ai_llm_base_url


@fixture
def service_ai_mcp_server(context) -> None:
    """ Fixture for service-ai-mcp-server service."""
    context.base_url = context.service_ai_mcp_server_base_url


@fixture
def service_ai_mcp_tools_manager(context) -> None:
    """ Fixture for service-ai-mcp-tools-manager service."""
    context.base_url = context.service_ai_mcp_tools_manager_base_url


@fixture
def service_ai_workflow(context) -> None:
    """ Fixture for service-ai-workflow service."""
    context.base_url = context.service_ai_workflow_base_url


@fixture
def create_internal_user_account(context, role="admin", domain_restriction=None):
    """ Fixture to create a user account with internal email and delete it in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        new_domain_name = None
        if domain_restriction:
            sub_domain = context.domain_name.split(".")[-1]  # Get the top level domain
            new_domain_name = (context.domain_name.split(".{}".format(sub_domain))[0] +
                               "domain{}.{}".format(generate_random_string(4), sub_domain)).lower()
        context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
        response_json = context.response_json
        existing_emails = [user["email"] for user in get_users_from_list_response(response_json)]
        context.internal_email_address = generate_unique_random_email_address(context, existing_emails, internal=True,
                                                                              new_domain_name=new_domain_name)
        json_data = load_test_data(test_data_dir="users", json_file_name="create_user_request_success.json")
        if role == "admin":
            json_data["user"]["roles"] = ["role_admin"]
        elif role == "contributor":
            json_data["user"]["roles"] = ["role_contributor"]
        elif role == "viewer":
            json_data["user"]["roles"] = ["role_viewer"]
        elif role == "no_access":
            json_data["user"]["roles"] = ["role_no_access"]
        else:
            raise NotImplementedError('User role "{}" is not implemented in the fixture.'.format(role))
        json_data["user"]["email"] = context.internal_email_address
        for _ in range(APIRetry.MAX_RETRIES):
            send_request(context=context, end_point_name="/internal/users", json_payload=json_data, http_method="POST")
            if int(context.response.status_code) == 200:
                break
            else:
                logging.warning('Failed to create internal user account {}. Response code: {}'
                                .format(context.internal_email_address, context.response.status_code))
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Internal user account {} is not created successfully after retrying {} '
                                 'times with delay of {} seconds'
                                 .format(context.internal_email_address, APIRetry.MAX_RETRIES, APIRetry.RETRY_DELAY))
        context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response_json
            if context.internal_email_address in str(response_json):
                logging.info("Internal user account {} is created successfully".format(context.internal_email_address))
                context.base_url = service_base_url  # Restore the original base URL before
                yield
                break
            else:
                context.execute_steps(
                    'when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Internal user account is not created successfully')
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.env_base_url  # Ensure we are using the main base URL
            if hasattr(context, "internal_email_address"):
                json_data = load_test_data(test_data_dir="users", json_file_name="delete_internal_user_request.json")
                json_data["email"] = context.internal_email_address
                send_request(context=context, end_point_name="/internal/users", http_method="DELETE",
                             json_payload=json_data)
                if int(context.response.status_code) != 200:
                    logging.warning("Internal user account {} is not deleted successfully. It may have already " \
                                    "deleted by the scenario. If that is not the case, please delete it manually."
                                    .format(context.internal_email_address))
                else:
                    logging.info("Internal user account {} is deleted successfully"
                                 .format(context.internal_email_address))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def create_user_account(context, role="admin"):
    """ Fixture to create a user account and delete it in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
        response_json = context.response_json
        existing_emails = [user["email"] for user in get_users_from_list_response(response_json)]
        context.email_address = generate_unique_random_email_address(context, existing_emails)
        json_data = load_test_data(test_data_dir="users", json_file_name="create_user_request_success.json")
        if role == "admin":
            json_data["user"]["roles"] = ["role_admin"]
        elif role == "contributor":
            json_data["user"]["roles"] = ["role_contributor"]
        elif role == "viewer":
            json_data["user"]["roles"] = ["role_viewer"]
        elif role == "no_access":
            json_data["user"]["roles"] = ["role_no_access"]
        else:
            raise NotImplementedError('User role "{}" is not implemented in the fixture.'.format(role))
        json_data["user"]["email"] = context.email_address
        for _ in range(APIRetry.MAX_RETRIES):
            send_request(context=context, end_point_name="/users/{}".format(context.email_address),
                         json_payload=json_data, http_method="POST")
            if int(context.response.status_code) == 200:
                break
            else:
                logging.warning('Failed to create user account {}. Response code: {}'
                                .format(context.email_address, context.response.status_code))
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('User account {} is not created successfully after retrying {} '
                                 'times with delay of {} seconds'
                                 .format(context.email_address, APIRetry.MAX_RETRIES, APIRetry.RETRY_DELAY))
        context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response_json
            if context.email_address in str(response_json):
                logging.info("User account {} is created successfully".format(context.email_address))
                context.base_url = service_base_url  # Restore the original base URL before
                yield
                break
            else:
                context.execute_steps(
                    'when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('User account is not created successfully')
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.env_base_url  # Ensure we are using the main base URL
            if hasattr(context, "email_address"):
                context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'
                                      .format(context.email_address))
                if int(context.response.status_code) != 200:
                    logging.warning("User account {} is not deleted successfully. It may have already deleted by the "
                                    "scenario. If that is not the case, please delete it manually."
                                    .format(context.email_address))
                else:
                    logging.info("User account {} is deleted successfully".format(context.email_address))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def create_admin_user_account(context):
    """ Fixture to create a user account and delete it in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
        response_json = context.response_json
        existing_emails = [user["email"] for user in get_users_from_list_response(response_json)]
        context.admin_email_address = generate_unique_random_email_address(context, existing_emails)
        json_data = load_test_data(test_data_dir="users", json_file_name="create_user_request_success.json")
        json_data["user"]["roles"] = ["role_admin"]
        json_data["user"]["email"] = context.admin_email_address
        for _ in range(APIRetry.MAX_RETRIES):
            send_request(context=context, end_point_name="/users/{}".format(context.admin_email_address),
                         json_payload=json_data, http_method="POST")
            if int(context.response.status_code) == 200:
                break
            else:
                logging.warning('Failed to create admin user account {}. Response code: {}'
                                .format(context.admin_email_address, context.response.status_code))
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Admin user account {} is not created successfully after retrying {} '
                                 'times with delay of {} seconds'
                                 .format(context.admin_email_address, APIRetry.MAX_RETRIES, APIRetry.RETRY_DELAY))
        context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response_json
            if context.admin_email_address in str(response_json):
                logging.info("Admin user account {} is created successfully".format(context.admin_email_address))
                context.base_url = service_base_url  # Restore the original base URL
                yield
                break
            else:
                context.execute_steps(
                    'when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('User account is not created successfully')
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.env_base_url  # Ensure we are using the main base URL
            if hasattr(context, "admin_email_address"):
                context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'
                                      .format(context.admin_email_address))
                if int(context.response.status_code) != 200:
                    logging.warning("User account {} is not deleted successfully. It may have already deleted by the "
                                    "scenario. If that is not the case, please delete it manually."
                                    .format(context.admin_email_address))
                else:
                    logging.info("User account {} is deleted successfully".format(context.admin_email_address))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def create_organization(context, organization_type="success"):
    """ Fixture to create an organization and delete it in the finally call. """
    try:
        use_fixture(create_user_account, context)
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        for _ in range(APIRetry.MAX_RETRIES):
            if organization_type == "success":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'.format("create_organization_request_success.json"))
            elif organization_type == "incorrect_host":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_incorrect_host.json"))
            elif organization_type == "incorrect_port":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_incorrect_port.json"))
            elif organization_type == "incorrect_user":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_incorrect_user.json"))
            elif organization_type == "incorrect_password":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_incorrect_password.json"))
            elif organization_type == "master_database":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_master_database.json"))
            elif organization_type == "claim_notes_enabled":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_success_claim_notes_enabled.json"))
            elif organization_type == "claim_notes_disabled":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_success_claim_notes_disabled.json"))
            elif organization_type == "api_oath2_success":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_api_oath2_success.json"))
            elif organization_type == "api_oath2_incorrect_client_id":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_api_oath2_incorrect_client_id.json"))
            elif organization_type == "api_oath2_incorrect_client_secret":
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_api_oath2_incorrect_client_secret.json"))
            else:
                raise NotImplementedError('Step is not implemented for Scenario - {}'.format(organization_type))
            response_json = context.response_json
            if "id" in response_json:
                break
            else:
                if (organization_type in ["api_oath2_success", "api_oath2_incorrect_client_id",
                                          "api_oath2_incorrect_client_secret"]
                        and "failed with status 429" in str(response_json).lower()):
                    time.sleep(APIRetry.ONE_MINUTE_RETRY_DELAY)
                logging.warning('Organization is not created successfully. Response code: {}'
                                .format(context.response.status_code))
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Organization is not created successfully after retrying {} '
                                 'times with delay of {} seconds'
                                 .format(APIRetry.MAX_RETRIES, APIRetry.RETRY_DELAY))
        response_json = context.response_json
        assert response_json.get("id"), \
            "Organization creation failed. Response does not contain organization id."
        assert response_json.get("name"), \
            "Organization creation failed. Response does not contain organization name."
        context.organization_id = str(response_json.get("id"))
        context.organization_name = str(response_json.get("name"))
        context.connection_password = context.payload.get("connections", [{}])[0].get("config", {}).get("password", "")
        context.organization_details = context.payload
        context.create_organization_status_code = context.response.status_code
        context.create_organization_response_body = context.response_json

        # Wait for newly created organization is reflected in the response of GET /organizations/all
        context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all?type=offset&page=1&size=100&sort=updated_at%3Adesc&debug=false"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response_json
            if context.organization_id in str(response_json):
                logging.info("Organization {} with id {} is created successfully".format(context.organization_name,
                                                                                         context.organization_id))
                break
            else:
                context.execute_steps('when I send a "GET" request to the endpoint "/organizations/all?type=offset&page=1&size=100&sort=updated_at%3Adesc&debug=false"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Organization is not created successfully')

        context.execute_steps('when I send a "GET" request to the endpoint "/organizations/{}"'
                              .format(context.organization_id))
        response_json = context.response_json
        assert "connection_ids" in response_json, \
            "Response of GET /organizations/<organization_id> does not contain connection_ids list."
        assert "connections" in response_json, \
            "Response of GET /organizations/<organization_id> does not contain connections object."
        context.connection_id_list = response_json["connection_ids"]
        for connection in response_json["connections"]:
            if connection.get("type") == "sql":
                context.connection_id = connection.get("id", "")
            elif connection.get("type") == "smb":
                context.smb_connection_id = connection.get("id", "")
            elif connection.get("type") == "api":
                context.connection_id = connection.get("id", "")
        if (organization_type not in
                ["api_oath2_success", "api_oath2_incorrect_client_id", "api_oath2_incorrect_client_secret"]):
            assert context.connection_id, \
                "Response of GET /organizations/<organization_id> does not contain SQL connection id."
            assert context.smb_connection_id, \
                "Response of GET /organizations/<organization_id> does not contain SMB connection id."
        else:
            assert context.connection_id, \
                "Response of GET /organizations/<organization_id> does not contain API connection id."
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            # Deleting connection first before deleting organization to avoid race conditions
            context.base_url = context.service_ai_gateway_base_url
            if hasattr(context, "connection_id_list"):
                for connection_id in context.connection_id_list:
                    if not _try_cleanup_request(
                            context,
                            "/connection-manager/api/v1/connections/{}".format(connection_id),
                            http_method="DELETE",
                            expected_status_codes=[204]):
                        logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                                        "scenario. If that is not the case, please delete it manually."
                                        .format(connection_id))
                    else:
                        logging.info("Connection {} is deleted successfully".format(connection_id))

            # Delete organization
            context.base_url = context.env_base_url  # Ensure we are using the main base URL
            if hasattr(context, "organization_id"):
                if not _try_cleanup_request(
                        context,
                        "/organizations/{}".format(context.organization_id),
                        http_method="DELETE",
                        expected_status_codes=[200]):
                    logging.warning("Organization id {} is not deleted successfully. It may have already deleted by the "
                                    "scenario. If that is not the case, please delete it manually."
                                    .format(context.organization_id))
                else:
                    logging.info("Organization {} is deleted successfully".format(context.organization_id))

            # Delete stale connection if it still exists
            context.base_url = context.service_ai_gateway_base_url
            _try_cleanup_request(
                context,
                "/data/api/v1/data/indices/connections/search",
                http_method="POST",
                json_payload=load_test_data(test_data_dir="gateway_service",
                                            json_file_name="get_stale_connections.json"))
            response_json = context.response_json
            if "hits" in response_json and response_json["hits"]["total"]["value"] > 0:
                logging.info("Found the stale Connection(s)...")
                for stale_connection in response_json["hits"]["hits"]:
                    logging.info("Stale Connection ID: {}".format(stale_connection["_id"]))
                if not _try_cleanup_request(
                        context,
                        "/data/api/v1/data/indices/connections/docs/delete-by-query",
                        http_method="POST",
                        json_payload=load_test_data(test_data_dir="gateway_service",
                                                    json_file_name="get_stale_connections.json"),
                        expected_status_codes=[200]):
                    logging.warning("Stale Connection(s) is not deleted successfully. Please delete it manually.")
                else:
                    logging.info("Stale Connection(s) is deleted successfully")

            # Delete stale Organization if it still exists
            _try_cleanup_request(
                context,
                "/data/api/v1/data/indices/organizations/search",
                http_method="POST",
                json_payload=load_test_data(test_data_dir="gateway_service",
                                            json_file_name="get_stale_organization.json"))
            response_json = context.response_json
            if "hits" in response_json and response_json["hits"]["total"]["value"] > 0:
                logging.info("Found the stale Organization(s)...")
                for stale_organization in response_json["hits"]["hits"]:
                    logging.info("Stale Organization ID: {}".format(stale_organization["_id"]))
                if not _try_cleanup_request(
                        context,
                        "/data/api/v1/data/indices/organizations/docs/delete-by-query",
                        http_method="POST",
                        json_payload=load_test_data(test_data_dir="gateway_service",
                                                    json_file_name="get_stale_organization.json"),
                        expected_status_codes=[200]):
                    logging.warning("Stale Organization(s) is not deleted successfully. Please delete it manually.")
                else:
                    logging.info("Stale Organization(s) is deleted successfully")

            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def organization_with_execution(context, is_athena_organization=False):
    """ Fixture to create an organization, starts claim pulling for it, and delete both the organization 
        and its execution in the finally call. """
    try:
        if not is_athena_organization:
            use_fixture(create_organization, context, organization_type="claim_notes_enabled")
        else:
            use_fixture(create_organization, context, organization_type="api_oath2_success")
        service_base_url = context.base_url
        context.base_url = context.service_ai_executor_base_url
        # Clean up queue before pulling claims
        context.execute_steps('when I send a "DELETE" request to the endpoint "/api/v1/executor/denied_claims/queue"')
        assert int(context.response.status_code) == 200, \
            ("Failed to clean up the queue using DELETE /api/v1/executor/denied_claims/queue endpoint. "
             "Response status code : {}".format(context.response.status_code))

        # Interrupt in-progress execution of an organization (if any) before pulling claims
        context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/executor/denied_claims/queue"')
        assert int(context.response.status_code) == 200, \
            ("Failed to get the queued or in-progress organization details using "
             "GET /api/v1/executor/denied_claims/queue endpoint. Response status code : {}"
             .format(context.response.status_code))
        response_json = context.response_json
        if ("running" in response_json and response_json["running"] and "organizations" in response_json["running"]
                and response_json["running"]["organizations"]):
            running_executions_details = response_json["running"]["organizations"]
            json_data = load_test_data(test_data_dir="executor_service",
                                       json_file_name="post_interrupt_request_success.json")
            for running_execution_details in running_executions_details:
                assert ("execution_id" in running_execution_details and running_execution_details["execution_id"]
                        and "org_id" in running_execution_details and running_execution_details["org_id"]), \
                    ("Invalid running execution details format in the response of the "
                     "GET /api/v1/executor/denied_claims/queue endpoint.")
                json_data["execution_id"] = running_execution_details["execution_id"]
                send_request(context=context, end_point_name="/api/v1/executions/interrupt", json_payload=json_data,
                             http_method="POST")
                assert int(context.response.status_code) == 200, \
                    ("Failed to interrupt the in-progress execution for organization id {} using "
                     "POST /api/v1/executor/denied_claims/interrupt/<org_id> endpoint. Response status code : {}"
                     .format(running_execution_details["org_id"], context.response.status_code))
                logging.info("In-progress execution with execution id {} for organization id {} is interrupted " \
                             "successfully.".format(running_execution_details["execution_id"],
                                                    running_execution_details["org_id"]))

        for _ in range(APIRetry.MAX_RETRIES):
            context.execute_steps('' \
                                  'when I send a "POST" request to the endpoint "/api/v1/executor/denied_claims/enqueue/{}"'
                                  .format(context.organization_id))
            if int(context.response.status_code) == 202:
                logging.info("Organization id {} is enqueued for claim pulling successfully using "
                             "POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint."
                             .format(context.organization_id))
                break
            elif int(context.response.status_code) == 409:
                response_json = context.response_json
                if "detail" in response_json and "Organization is already active" in response_json["detail"]:
                    logging.info("Organization id {} is already active for claim pulling. Proceeding with the " \
                                 "existing execution.".format(context.organization_id))
                    break
                else:
                    logging.info("Waiting for the in-progress execution to be completed. Retrying after {} seconds."
                                 .format(APIRetry.MID_RETRY_DELAY))
                    time.sleep(APIRetry.MID_RETRY_DELAY)
            # Handed 503 error for the downstream_dispatch_failed to avoid test failures due to bug - AI-14464.
            elif int(context.response.status_code) == 503:
                response_json = context.response_json
                if "detail" in response_json and response_json["detail"] == "downstream_dispatch_failed":
                    logging.info("Downstream dispatch failed. Retrying after {} seconds."
                                 .format(APIRetry.MID_RETRY_DELAY))
                    time.sleep(APIRetry.MID_RETRY_DELAY)
            else:
                raise AssertionError("Failed to enqueue the organization id {} for claim pulling using "
                                     "POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint. "
                                     "Response status code : {}".format(context.organization_id,
                                                                        context.response.status_code))
        else:
            raise AssertionError("Failed to enqueue the organization id {} for claim pulling using "
                                 "POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint even after retries. "
                                 "Response status code : {}".format(context.organization_id,
                                                                    context.response.status_code))

        context.base_url = context.service_ai_gateway_base_url
        json_data = load_test_data(test_data_dir="gateway_service",
                                   json_file_name="get_execution_id_by_organization_id.json")
        json_data["query"]["term"]["organization_id.keyword"] = context.organization_id
        for _ in range(APIRetry.MAX_ES_RETRIES):
            send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/search",
                         json_payload=json_data, http_method="POST")
            assert context.response.status_code == 200, \
                ("Failed to execute the POST /data/api/v1/data/indices/executions/search endpoint "
                 "with valid Organization ID in the request body. Response status code : {}"
                 .format(context.response.status_code))
            json_response = context.response_json
            if ("hits" in json_response and "total" in json_response["hits"] and
                    json_response["hits"]["total"]["value"] < 1):
                time.sleep(APIRetry.LONG_RETRY_DELAY)
                continue
            if (json_response["hits"]["total"]["value"] > 0 and "hits" in json_response["hits"] and
                    len(json_response["hits"]["hits"]) > 0):
                break
        else:
            raise AssertionError("hits with total value greater than 0 is not found in the response of "
                                 "POST /data/api/v1/data/indices/executions/search endpoint for "
                                 "Organization ID: {} .".format(context.organization_id))
        context.execution_id = json_response["hits"]["hits"][0]["_id"]
        assert context.execution_id is not None, \
            ("Execution ID is not found in the response of POST /data/api/v1/data/indices/executions/search "
             "endpoint with valid Organization ID {} in the request body.".format(context.organization_id))
        logging.info("Execution ID {} is created for Organization ID {}.".format(context.execution_id,
                                                                                 context.organization_id))
        context.execution_search_by_organization_id_response = context.response_json

        send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/docs/{}"
                     .format(context.execution_id), http_method="GET")
        assert context.response.status_code == 200, \
            ("Failed to execute the GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint "
             "with valid execution ID for denied claims remediation workflow. Response status code : {}"
             .format(context.response.status_code))
        context.get_execution_details_response = context.response_json

        json_data = load_test_data(test_data_dir="gateway_service",
                                   json_file_name="get_execution_steps_by_organization_id.json")
        json_data["query"]["term"]["organization_id.keyword"] = context.organization_id
        for _ in range(APIRetry.MAX_ES_RETRIES):
            send_request(context=context, end_point_name="/data/api/v1/data/indices/execution_steps/search",
                         json_payload=json_data, http_method="POST")
            assert context.response.status_code == 200, \
                ("Failed to execute the POST /data/api/v1/data/indices/execution_steps/search endpoint "
                 "with valid Organization ID in the request body. Response status code : {}"
                 .format(context.response.status_code))
            json_response = context.response_json
            if ("hits" in json_response and "total" in json_response["hits"] and
                    json_response["hits"]["total"]["value"] < 1):
                time.sleep(APIRetry.MID_RETRY_DELAY)
                continue
            if (json_response["hits"]["total"]["value"] > 0 and "hits" in json_response["hits"] and
                    len(json_response["hits"]["hits"]) > 0):
                break
        else:
            raise AssertionError("hits with total value greater than 0 is not found in the response of "
                                 "POST /data/api/v1/data/indices/execution_steps/search endpoint for "
                                 "Organization ID: {} .".format(context.organization_id))
        context.execution_step_id = json_response["hits"]["hits"][0]["_id"]
        assert context.execution_step_id is not None, \
            ("Execution Step ID is not found in the response of POST /data/api/v1/data/indices/execution_steps/search"
             " endpoint with valid Organization ID {} in the request body.".format(context.organization_id))
        logging.info("Execution Step ID {} is created for Organization ID {}.".format(context.execution_step_id,
                                                                                      context.organization_id))
        context.execution_steps_search_by_organization_id_response = context.response_json

        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.service_ai_gateway_base_url
            if hasattr(context, "execution_id") and hasattr(context, "organization_id"):
                execution_id = context.execution_id if hasattr(context, "execution_id") else None
                if not execution_id:
                    logging.warning("Execution ID for the organization {} is not found."
                                    .format(context.organization_id))
                else:
                    context.execute_steps('when I send a "DELETE" request to the endpoint '
                                          '"/data/api/v1/data/indices/executions/{}?refresh=true"'
                                          .format(execution_id))
                    if int(context.response.status_code) != 200:
                        logging.warning("Execution id {} of Organization ID {} is not deleted successfully. It may "
                                        "have already deleted by the scenario. If that is not the case, please delete "
                                        "it manually.".format(execution_id, context.organization_id))
                    else:
                        logging.info("Execution {} is deleted successfully for organization {}."
                                     .format(execution_id, context.organization_id))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def organization_with_interrupted_execution(context, is_athena_organization=False):
    """ Fixture to create an organization, starts claim pulling for it, interrupt the execution and delete both 
        the organization and its execution in the finally call. """
    try:
        use_fixture(organization_with_execution, context, is_athena_organization=is_athena_organization)
        service_base_url = context.base_url
        context.base_url = context.service_ai_executor_base_url
        json_data = load_test_data(test_data_dir="executor_service",
                                   json_file_name="post_interrupt_request_success.json")
        json_data["execution_id"] = context.execution_id
        send_request(context=context, end_point_name="/api/v1/executions/interrupt", json_payload=json_data,
                     http_method="POST")
        assert int(context.response.status_code) == 200, \
            ("Failed to interrupt the execution by using the POST /api/v1/executions/interrupt endpoint. "
             "Response status code : {}".format(context.response.status_code))

        # Wait until execution is status is updated
        for _ in range(APIRetry.MAX_ES_RETRIES):
            context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/executions/{}"'
                                  .format(context.execution_id))
            response_json = context.response_json
            assert int(context.response.status_code) == 200, \
                ("Failed to get execution details by using the GET /api/v1/executions/{} endpoint. "
                 "Response status code : {}".format(context.execution_id, context.response.status_code))
            assert "status" in response_json, \
                ("Execution status is not found in the response of GET /api/v1/executions/{} endpoint for "
                 "valid execution ID.".format(context.execution_id))
            if response_json.get("status").lower() in ("interrupted", "interrupt_requested"):
                logging.info("Execution ID {} for Organization ID {} is interrupted successfully."
                             .format(context.execution_id, context.organization_id))
                break
            else:
                time.sleep(APIRetry.MID_RETRY_DELAY)
        else:
            raise AssertionError("Execution ID {} for Organization ID {} is not interrupted."
                                 .format(context.execution_id, context.organization_id))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def organization_with_wait_for_interrupted_execution(context):
    """ Fixture to create an organization, starts claim pulling for it,  interrupt the execution, wait for execution 
        is interrupted and delete both the organization and its execution in the finally call. """
    try:
        use_fixture(organization_with_interrupted_execution, context)
        service_base_url = context.base_url
        context.base_url = context.service_ai_executor_base_url
        # Wait until execution is interrupted
        for _ in range(APIRetry.MAX_ES_RETRIES):
            context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/executions/{}"'
                                  .format(context.execution_id))
            response_json = context.response_json
            assert int(context.response.status_code) == 200, \
                ("Failed to get execution details by using the GET /api/v1/executions/{} endpoint. "
                 "Response status code : {}".format(context.execution_id, context.response.status_code))
            assert "status" in response_json, \
                ("Execution status is not found in the response of GET /api/v1/executions/{} endpoint for "
                 "valid execution ID.".format(context.execution_id))
            if response_json.get("status").lower() == "interrupted":
                logging.info("Status of Execution with ID {} for Organization ID {} is updated to interrupted."
                             .format(context.execution_id, context.organization_id))
                break
            else:
                time.sleep(APIRetry.MID_RETRY_DELAY)
        else:
            raise AssertionError("Execution ID {} for Organization ID {} is not interrupted."
                                 .format(context.execution_id, context.organization_id))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def organization_with_restarted_execution(context):
    """ Fixture to create an organization, starts claim pulling for it,  interrupt the execution, restart the execution 
        and delete both the organization and its execution in the finally call. """
    try:
        use_fixture(organization_with_wait_for_interrupted_execution, context)
        service_base_url = context.base_url
        context.base_url = context.service_ai_gateway_base_url
        # Restart the execution
        context.execute_steps('when I send a "POST" request to the endpoint "/workflow/api/v1/executions/{}/restart"'
                              .format(context.execution_id))
        assert int(context.response.status_code) == 200, \
            ("Failed to restart the execution {} . "
             "Response status code : {}".format(context.execution_id, context.response.status_code))
        response_json = context.response_json
        assert "success" in response_json and response_json["success"] is True, \
            "Success field in the response is not true as expected."
        assert response_json.get("new_execution_id"), \
            "'new_execution_id' field is missing or it is empty in the response."
        context.restarted_execution_id = response_json["new_execution_id"]

        # Wait until new execution is created
        json_data = load_test_data(test_data_dir="gateway_service",
                                   json_file_name="get_execution_id_by_organization_id.json")
        json_data["query"]["term"]["organization_id.keyword"] = context.organization_id
        for _ in range(APIRetry.MAX_ES_RETRIES):
            send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/search",
                         json_payload=json_data, http_method="POST")
            assert context.response.status_code == 200, \
                ("Failed to execute the POST /data/api/v1/data/indices/executions/search endpoint "
                 "with valid Organization ID in the request body. Response status code : {}"
                 .format(context.response.status_code))
            json_response = context.response_json
            if ("hits" in json_response and "total" in json_response["hits"] and
                    json_response["hits"]["total"]["value"] == 2):
                break
            else:
                time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError("2 records are not found for the restarted execution in the response of the " \
                                 "POST /data/api/v1/data/indices/executions/search endpoint "
                                 "for Organization ID: {} after {} retries."
                                 .format(context.organization_id, APIRetry.MAX_ES_RETRIES))
        assert ("hits" in json_response and "hits" in json_response["hits"] and
                len(json_response["hits"]["hits"]) == 2), \
            ("hits with hits array is not found or the number of execution is not 2 for the restarted execution, "
             "in the response of POST /data/api/v1/data/indices/executions/search endpoint for Organization ID: {}"
             .format(context.organization_id))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def pull_claims_denied_claims_enqueue_organization_id_endpoint(context, is_athena_organization=False):
    """ Fixture to create an organization with claim notes enabled, pull claims using the 
        POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint, 
        and delete the organization with its execution ID in the finally call. """
    try:
        use_fixture(organization_with_execution, context, is_athena_organization=is_athena_organization)
        service_base_url = context.base_url
        context.base_url = context.service_ai_gateway_base_url
        json_data = load_test_data(test_data_dir="gateway_service",
                                   json_file_name="get_claim_processing_by_organization_id.json")
        json_data["query"]["term"]["org_id.keyword"] = context.organization_id
        for _ in range(APIRetry.MAX_ES_RETRIES):
            send_request(context=context, end_point_name="/data/api/v1/data/indices/claim_processing/search",
                         json_payload=json_data, http_method="POST")
            assert context.response.status_code == 200, \
                ("Failed to execute the POST /data/api/v1/data/indices/claim_processing/search endpoint "
                 "with valid Organization ID in the request body. Response status code : {}"
                 .format(context.response.status_code))
            json_response = context.response_json
            if ("hits" in json_response and "total" in json_response["hits"] and
                    json_response["hits"]["total"]["value"] < 1):
                time.sleep(APIRetry.LONG_RETRY_DELAY)
                continue
            if (json_response["hits"]["total"]["value"] > 0 and "hits" in json_response["hits"] and
                    len(json_response["hits"]["hits"]) > 0):
                break
        else:
            raise AssertionError("hits with total value greater than 0 is not found in the response of "
                                 "POST /data/api/v1/data/indices/claim_processing/search endpoint for "
                                 "Organization ID: {} .".format(context.organization_id))
        context.claim_processing_response = context.response_json
        logging.info("Claims are pulled in claim processing index successfully for the organization ID: {}."
                     .format(context.organization_id))

        json_data = load_test_data(test_data_dir="gateway_service",
                                   json_file_name="get_master_schema_by_organization_id.json")
        json_data["query"]["term"]["org_id"] = context.organization_id
        for _ in range(APIRetry.MAX_ES_RETRIES):
            send_request(context=context, end_point_name="/data/api/v1/data/indices/master_schema/search",
                         json_payload=json_data, http_method="POST")
            assert context.response.status_code == 200, \
                ("Failed to execute the POST /data/api/v1/data/indices/master_schema/search endpoint "
                 "with valid Organization ID in the request body. Response status code : {}"
                 .format(context.response.status_code))
            json_response = context.response_json
            if ("hits" in json_response and "total" in json_response["hits"] and
                    json_response["hits"]["total"]["value"] < 1):
                time.sleep(APIRetry.LONG_RETRY_DELAY)
                continue
            if (json_response["hits"]["total"]["value"] > 0 and "hits" in json_response["hits"] and
                    len(json_response["hits"]["hits"]) > 0):
                break
        else:
            raise AssertionError("hits with total value greater than 0 is not found in the response of "
                                 "POST /data/api/v1/data/indices/master_schema/search endpoint for "
                                 "Organization ID: {} .".format(context.organization_id))
        context.master_schema_response = context.response_json
        logging.info("Claims are pulled in master schema index successfully for the organization ID: {}."
                     .format(context.organization_id))

        json_data = load_test_data(test_data_dir="gateway_service",
                                   json_file_name="get_claims_by_organization_id.json")
        json_data["query"]["term"]["organization_id"] = context.organization_id
        for _ in range(APIRetry.MAX_ES_RETRIES):
            send_request(context=context, end_point_name="/data/api/v1/data/indices/claims/search",
                         json_payload=json_data, http_method="POST")
            assert context.response.status_code == 200, \
                ("Failed to execute the POST /data/api/v1/data/indices/claims/search endpoint with valid "
                 "Organization ID in the request body. Response status code : {}"
                 .format(context.response.status_code))
            json_response = context.response_json
            if ("hits" in json_response and "total" in json_response["hits"] and
                    json_response["hits"]["total"]["value"] < 1):
                time.sleep(APIRetry.LONG_RETRY_DELAY)
                continue
            if (json_response["hits"]["total"]["value"] > 0 and "hits" in json_response["hits"] and
                    len(json_response["hits"]["hits"]) > 0):
                break
        else:
            raise AssertionError("hits with total value greater than 0 is not found in the response of "
                                 "POST /data/api/v1/data/indices/claims/search endpoint for "
                                 "Organization ID: {} .".format(context.organization_id))
        json_response = context.response_json
        context.claims_index_response = json_response
        context.pulled_claim_backend_id = json_response["hits"]["hits"][0].get("_id")
        claim_data = json_response["hits"]["hits"][0].get("_source", {})
        assert claim_data, "Claim data is not found in the first hit of the response of POST "
        "/data/api/v1/data/indices/claims/search endpoint"
        assert "id" in claim_data, "Claim ID is not found in the claim data of the response of POST " \
                                   "/data/api/v1/data/indices/claims/search endpoint"
        assert "source_claim_guid" in claim_data, \
            ("Claim GUID is not found in the claim data of the response of "
             "the POST /data/api/v1/data/indices/claims/search endpoint")
        claim_id = claim_data["id"]
        context.pulled_claim_id = claim_id
        context.pulled_claim_guid = claim_data["source_claim_guid"]
        logging.info("Claims are pulled in claims index successfully for the organization ID: {}."
                     .format(context.organization_id))

        context.base_url = context.service_ai_executor_base_url
        send_request(context=context, end_point_name="/api/v1/executions/{}".format(context.execution_id),
                     http_method="GET")
        assert context.response.status_code == 200, \
            ("Failed to execute the GET /api/v1/executions/<execution_id> endpoint with valid Execution ID. "
             "Response status code : {}".format(context.response.status_code))
        context.get_execution_details_by_execution_id_response = context.response_json

        send_request(context=context,
                     end_point_name="/api/v1/executions/{}/steps?sort_by=timestamp&sort_direction=desc&size=100"
                     .format(context.execution_id),
                     http_method="GET")
        assert context.response.status_code == 200, \
            ("Failed to execute the GET /api/v1/executions/<execution_id>/steps endpoint with valid Execution ID. "
             "Response status code : {}".format(context.response.status_code))
        response_json = context.response_json
        assert isinstance(response_json, list) and len(response_json), \
            ("Response of GET /api/v1/executions/<execution_id>/steps endpoint is not a non-empty list for "
             "valid execution ID.")
        for execution_step_details in response_json:
            if execution_step_details["claim_id"] == context.pulled_claim_guid:
                context.execution_step_id = execution_step_details["id"]
                break
        else:
            raise AssertionError("Execution step details with claim ID matching the pulled claim GUID is not found in "
                                 "the response of GET /api/v1/executions/<execution_id>/steps endpoint.")
        assert context.execution_step_id is not None, \
            "Execution Step ID for the pulled claim is not found in the response "
        "of GET /api/v1/executions/<execution_id>/steps endpoint."
        context.get_execution_steps_by_execution_id_response = context.response_json

        send_request(context=context, end_point_name="/api/v1/executions/{}/steps/{}"
                     .format(context.execution_id, context.execution_step_id), http_method="GET")
        assert context.response.status_code == 200, \
            ("Failed to execute the GET /api/v1/executions/<execution_id>/steps/<step_id> endpoint with valid "
             "Execution ID and Execution Step ID. Response status code : {}".format(context.response.status_code))
        context.get_execution_step_details_response = context.response_json

        send_request(context=context,
                     end_point_name="/api/v1/executions/steps/{}?sort_by=timestamp&sort_direction=desc&size=100"
                     .format(context.pulled_claim_guid),
                     http_method="GET")
        assert context.response.status_code == 200, \
            ("Failed to execute the GET /api/v1/executions/steps/<claim_id> endpoint with valid Claim GUID. "
             "Response status code : {}".format(context.response.status_code))
        context.get_execution_step_details_by_claim_id_response = context.response_json

        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def pull_claims_denied_claims_and_delete_organization(context):
    """ Fixture to create an organization with claim notes enabled, pull claims using the 
        POST /api/v1/executor/denied_claims/enqueue/<org_id> endpoint, and delete the organization using the 
        DELETE /organizations/<organization_id> endpoint. """
    try:
        use_fixture(pull_claims_denied_claims_enqueue_organization_id_endpoint, context)
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "DELETE" request to the endpoint "/organizations/{}"'
                              .format(context.organization_id))
        if int(context.response.status_code) != 200:
            logging.warning("Organization id {} is not deleted successfully. It may have already deleted by the "
                            "scenario. If that is not the case, please delete it manually."
                            .format(context.organization_id))
        else:
            logging.info("Deletion is called successfully for an Organization {}".format(context.organization_id))

        # Checking if the Organization is deleted successfully
        context.execute_steps(
            'when I send a "GET" request to the endpoint "/organizations/all?type=offset&page=1&size=1000"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response_json
            if context.organization_id not in str(response_json):
                logging.info("Organization {} with id {} is deleted successfully".format(context.organization_name,
                                                                                         context.organization_id))
                context.base_url = service_base_url  # Restore the original base URL
                break
            else:
                context.execute_steps(
                    'when I send a "GET" request to the endpoint "/organizations/all?type=offset&page=1&size=1000"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('Organization is not deleted successfully')

        # Checking if the Execution and is deleted successfully on deleting an Organization
        context.base_url = context.service_ai_gateway_base_url
        json_data = load_test_data(test_data_dir="gateway_service",
                                   json_file_name="get_execution_id_by_organization_id.json")
        json_data["query"]["term"]["organization_id.keyword"] = context.organization_id
        for _ in range(APIRetry.MAX_ES_RETRIES):
            send_request(context=context, end_point_name="/data/api/v1/data/indices/executions/search",
                         json_payload=json_data, http_method="POST")
            assert context.response.status_code == 200, \
                ("Failed to execute the POST /data/api/v1/data/indices/executions/search endpoint "
                 "with valid Organization ID in the request body. "
                 "Response status code : {}".format(context.response.status_code))
            json_response = context.response_json
            if ("hits" in json_response and "total" in json_response["hits"] and
                    json_response["hits"]["total"]["value"] > 0):
                time.sleep(APIRetry.MID_RETRY_DELAY)
                continue
            if (json_response["hits"]["total"]["value"] < 1 and "hits" in json_response["hits"] and
                    len(json_response["hits"]["hits"]) < 1):
                break
        else:
            raise AssertionError("hits found found in the response of "
                                 "POST /data/api/v1/data/indices/executions/search endpoint for the deleted "
                                 "Organization ID: {} .".format(context.organization_id))

        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


def add_mock_claims_in_organization(context, organization_id):
    """ This method is used in the fixtures to add mock claims in the organization created for tests. """
    try:
        service_base_url = context.base_url
        context.base_url = context.service_ai_gateway_base_url
        json_file_names = ["upsert_claim_request_mock_data_01.json", "upsert_claim_request_mock_data_02.json",
                           "upsert_claim_request_mock_data_03.json"]
        for json_file in json_file_names:
            json_data = load_test_data(test_data_dir="gateway_service", json_file_name=json_file)
            json_data["organization_id"] = organization_id
            send_request(context=context, end_point_name="/claim/api/v1/claims", http_method="PUT",
                         json_payload=json_data)
            assert int(context.response.status_code) == 201, \
                ("Failed to add claim in the organization {} created for tests. "
                 "Response status Code: {}".format(organization_id, context.response.status_code))
        # Fetch mock claims using POST /claims API to verify if mock claims are added successfully, 
        # and to get the mock claim details which will be used in the scenarios. 
        # If the claims are not fetched successfully, then there is no point of running the scenarios which depend on 
        # this fixture, hence we are raising assertion error in that case.
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.mock_claims_exist = False
        context.mock_claim_id_list = []
        context.mock_claim_details_list = []
        json_data = load_test_data(test_data_dir="claims",
                                   json_file_name="post_claims_request_basic_with_organization_success.json")
        json_data["organizationIds"] = [organization_id]
        send_request(context=context, end_point_name="/claims", json_payload=json_data,
                     http_method="POST")
        response_json = context.response_json
        assert int(context.response.status_code) == 200, \
            ("Failed to fetch claims using the POST /claims API. "
             "Response status Code: {}".format(context.response.status_code))
        assert ("totals" in response_json and "count" in response_json["totals"] and
                int(response_json["totals"]["count"]) > 1), "Sufficient claims are not fetched by the POST /claims API."
        assert "docs" in response_json, "No claim documents found in the response."
        context.mock_claims_exist = True
        for claim in response_json["docs"]:
            context.mock_claim_id_list.append(claim["id"])
            claim_backend_id = claim.get("uniqueId")
            claim["backend_id"] = claim_backend_id
            context.execute_steps('when I send a "GET" request to the endpoint "/organizations/{}"'
                                  .format(organization_id))
            response_json = context.response_json
            assert "connection_ids" in response_json, \
                ('Connection ID not found in the response of GET "/organizations/{}" endpoint'.format(organization_id))
            connection_id_list = response_json.get("connection_ids")
            ehr_connection_id = None
            for connection_id in connection_id_list:
                context.execute_steps('when I send a "GET" request to the endpoint "/connections/{}"'
                                      .format(connection_id))
                response_json = context.response_json
                assert "type" in response_json, \
                    ('type parameter is not found in the response of GET "/connections/{}" endpoint'
                     .format(organization_id))
                if response_json["type"] == "sql":
                    ehr_connection_id = response_json.get("id", "")
                    break
            claim["connection_id"] = ehr_connection_id
            context.execute_steps('when I send a "GET" request to the endpoint "/claims/{}"'.format(claim_backend_id))
            response_json = context.response_json
            assert response_json.get("source_claim_guid") is not None, \
                ("Claim GUID is not found in the claim details for claim id: {}"
                 .format(claim_backend_id))
            claim["claim_guid"] = response_json.get("source_claim_guid")
            context.mock_claim_details_list.append(claim)
        assert len(context.mock_claim_id_list) > 0, "Mock claim IDs list is empty."
        assert len(context.mock_claim_details_list) > 0, "Mock claim details list is empty."
        for claim in context.mock_claim_details_list:
            assert "claim_guid" in claim and claim["claim_guid"] is not None, ("Claim guid is not found for claim id: {}"
                                                                               .format(claim["id"]))
            assert "connection_id" in claim and claim["connection_id"] is not None, \
                ("Connection id is not found for claim id: {}".format(claim["id"]))
            assert "backend_id" in claim and claim["backend_id"] is not None, ("Backend id is not found for claim id: {}"
                                                                               .format(claim["id"]))
        logging.info("Mock claims are added successfully to the organization {} created for tests."
                     .format(organization_id))
        context.base_url = service_base_url  # Restore the original base URL
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def organization_with_mock_claims(context):
    """ Fixture to create an organization, add mock claims in it and delete the organization in the finally call. """
    try:
        service_base_url = context.base_url
        use_fixture(create_organization, context, "claim_notes_enabled")
        add_mock_claims_in_organization(context, context.organization_id)
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def multiple_organizations_with_mock_claims(context, number_of_organizations=1):
    """ Fixture to create multiple organizations, and delete them in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        organization_id_list = []
        connection_id_dict = {}
        organization_name_dict = {}
        use_fixture(create_multiple_user_accounts, context, number_of_users=number_of_organizations)
        email_address_list = context.email_addresses
        mock_claims_exist_all_organizations = [False] * number_of_organizations
        for organization_number in range(number_of_organizations):
            context.email_address = email_address_list[organization_number]
            for _ in range(APIRetry.MAX_RETRIES):
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/organizations/multiconnection/create" with "{}" json file in the '
                                      '"organization" directory'
                                      .format("create_organization_request_success_claim_notes_enabled.json"))
                response_json = context.response_json
                if "id" in response_json:
                    break
                else:
                    logging.warning('Organization is not created successfully. Response code: {}'
                                    .format(context.response.status_code))
                time.sleep(APIRetry.RETRY_DELAY)
            else:
                raise AssertionError('Organization is not created successfully after retrying {} '
                                     'times with delay of {} seconds'
                                     .format(APIRetry.MAX_RETRIES, APIRetry.RETRY_DELAY))
            response_json = context.response_json
            assert "id" in response_json, "Organization creation failed. Response does not contain organization id."
            assert "name" in response_json, "Organization creation failed. "
            "Response does not contain organization name."
            assert "connection_ids" in response_json, \
                "Organization creation failed. Response does not contain connection ids."
            organization_id = str(response_json.get("id", ""))
            organization_id_list.append(organization_id)
            organization_name = str(response_json.get("name", ""))
            connection_id_dict[organization_id] = response_json.get("connection_ids", [])
            organization_name_dict[organization_id] = organization_name
            context.execute_steps(
                'when I send a "GET" request to the endpoint "/organizations/all?type=offset&page=1&size=1000"')
            for _ in range(APIRetry.MAX_RETRIES):
                response_json = context.response_json
                if organization_id in str(response_json):
                    logging.info("Organization {} with id {} is created successfully".format(organization_name,
                                                                                             organization_id))
                    break
                else:
                    context.execute_steps(
                        'when I send a "GET" request to the endpoint "/organizations/all?type=offset&page=1&size=1000"'
                    )
                time.sleep(APIRetry.RETRY_DELAY)
            else:
                raise AssertionError('Organization is not created successfully')
            add_mock_claims_in_organization(context, organization_id)
            if context.mock_claims_exist:
                mock_claims_exist_all_organizations[organization_number] = True
        context.organization_id_list = organization_id_list
        context.connection_id_dict = connection_id_dict
        context.organization_name_dict = organization_name_dict
        context.mock_claims_exist_all_organizations = mock_claims_exist_all_organizations
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            # Deleting connection first before deleting organization to avoid race conditions
            context.base_url = context.service_ai_gateway_base_url
            if hasattr(context, "organization_id_list") and hasattr(context, "connection_id_dict"):
                for organization_id in context.organization_id_list:
                    connection_id_list = context.connection_id_dict.get(organization_id, [])
                    for connection_id in connection_id_list:
                        context.execute_steps(
                            'when I send a "DELETE" request to the endpoint "/connection-manager/api/v1/connections/{}"'
                            .format(connection_id))
                        if int(context.response.status_code) != 204:
                            logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                                            "scenario. If that is not the case, please delete it manually."
                                            .format(connection_id))
                        else:
                            logging.info("Connection {} of Organization {} is deleted successfully"
                                         .format(connection_id, organization_id))

            # Delete organization
            context.base_url = context.env_base_url  # Ensure we are using the main base URL
            if hasattr(context, "organization_id_list"):
                for organization_id in context.organization_id_list:
                    context.execute_steps('when I send a "DELETE" request to the endpoint "/organizations/{}"'
                                          .format(organization_id))
                    if int(context.response.status_code) != 200:
                        logging.warning("Organization id {} is not deleted successfully. It may have already deleted by the "
                                        "scenario. If that is not the case, please delete it manually."
                                        .format(organization_id))
                    else:
                        logging.info("Organization {} is deleted successfully".format(organization_id))

            # Delete stale connection if it still exists
            context.base_url = context.service_ai_gateway_base_url
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/data/api/v1/data/indices/connections/search" with "{}" json file in the '
                                  '"gateway_service" directory'.format("get_stale_connections.json"))
            response_json = context.response_json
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

            # Delete stale Organization if it still exists
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/data/api/v1/data/indices/organizations/search" with "{}" json file in the '
                                  '"gateway_service" directory'.format("get_stale_organization.json"))
            response_json = context.response_json
            if "hits" in response_json and response_json["hits"]["total"]["value"] > 0:
                logging.info("Found the stale Organization(s)...")
                for stale_organization in response_json["hits"]["hits"]:
                    logging.info("Stale Organization ID: {}".format(stale_organization["_id"]))
                context.execute_steps('when I send a "POST" request to the endpoint '
                                      '"/data/api/v1/data/indices/organizations/docs/delete-by-query" with "{}"' \
                                      ' json file in the "gateway_service" directory'
                                      .format("get_stale_organization.json"))
                if int(context.response.status_code) != 200:
                    logging.warning("Stale Organization(s) is not deleted successfully. Please delete it manually.")
                else:
                    logging.info("Stale Organization(s) is deleted successfully")

            context.base_url = service_base_url  # Restore the original base 
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def create_organization_and_update_claim_notes(context, claim_notes_status=False):
    """ Fixture to create an organization, update the claim notes status and delete it in the finally call. """
    try:
        claim_notes_status_str = "claim_notes_enabled" if claim_notes_status else "claim_notes_disabled"
        use_fixture(create_organization, context, claim_notes_status_str)
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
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
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def create_multiple_user_accounts(context, number_of_users=3):
    """ Fixture to create multiple user accounts and delete them in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
        response_json = context.response_json
        existing_emails = [user["email"] for user in get_users_from_list_response(response_json)]
        context.email_addresses = []
        for _ in range(number_of_users):
            email_address = generate_unique_random_email_address(context, existing_emails)
            context.email_addresses.append(email_address)
        for email_address in context.email_addresses:
            json_data = load_test_data(test_data_dir="users", json_file_name="create_user_request_success.json")
            json_data["user"]["email"] = email_address
            for _ in range(APIRetry.MAX_RETRIES):
                send_request(context=context, end_point_name="/users/{}".format(email_address), json_payload=json_data,
                             http_method="POST")
                if int(context.response.status_code) == 200:
                    break
                else:
                    logging.warning('Failed to create user account {}. Response code: {}'
                                    .format(email_address, context.response.status_code))
                time.sleep(APIRetry.RETRY_DELAY)
            else:
                raise AssertionError('User account {} is not created successfully after retrying {} '
                                     'times with delay of {} seconds'
                                     .format(email_address, APIRetry.MAX_RETRIES, APIRetry.RETRY_DELAY))
        context.execute_steps('when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response_json
            email_addresses_present = 0
            for email_address in context.email_addresses:
                if email_address in str(response_json):
                    email_addresses_present += 1
            if email_addresses_present == len(context.email_addresses):
                logging.info("All user accounts {} are created successfully".format(str(context.email_addresses)))
                context.base_url = service_base_url
                yield
                break
            else:
                context.execute_steps(
                    'when I send a "GET" request to the endpoint "/users/list?type=offset&page=1&size=1000"')
            time.sleep(APIRetry.RETRY_DELAY)
        else:
            raise AssertionError('User account is not created successfully')
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.env_base_url  # Ensure we are using the main base URL
            if hasattr(context, "email_addresses"):
                for email_address in context.email_addresses:
                    context.execute_steps('when I send a "DELETE" request to the endpoint "/users/{}"'
                                          .format(email_address))
                    if int(context.response.status_code) != 200:
                        logging.warning("User account {} is not deleted successfully. It may have already deleted by the "
                                        "scenario. If that is not the case, please delete it manually."
                                        .format(email_address))
                    else:
                        logging.info("User account {} is deleted successfully".format(email_address))
            context.base_url = service_base_url
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def security_configuration(context, active_domain=False):
    """ Fixture to add security configurations for IP and domain and delete those in the finally call. """
    try:
        if not active_domain:
            context.execute_steps('when I send a "POST" request to the endpoint "/security/config" '
                                  'with "{}" json file in the "security_configuration" '
                                  'directory'.format("add_security_configurations_request_success.json"))
        else:
            if context.domain_name == "ailevate.com":
                context.execute_steps('when I send a "POST" request to the endpoint "/security/config" '
                                      'with "{}" json file in the "security_configuration" directory'
                                      .format("add_security_configurations_request_active_domain_success2.json"))
            else:
                context.execute_steps('when I send a "POST" request to the endpoint "/security/config" '
                                      'with "{}" json file in the "security_configuration" directory'
                                      .format("add_security_configurations_request_active_domain_success1.json"))
        context.security_configurations = context.payload
        context.execute_steps('when I send a "GET" request to the endpoint "/security/config"')
        for _ in range(APIRetry.MAX_RETRIES):
            response_json = context.response_json
            assert "properties" in response_json, "Response JSON does not contain 'properties' key"
            assert "domainSettings" in response_json["properties"], \
                "Response JSON does not contain 'domainSettings' key"
            assert "ipSettings" in response_json["properties"], "Response JSON does not contain 'ipSettings' key"
            assert "domains" in response_json["properties"]["domainSettings"], \
                "Response JSON does not contain 'domains' key under 'domainSettings'"
            assert "ips" in response_json["properties"]["ipSettings"], \
                "Response JSON does not contain 'ips' key under 'ipSettings'"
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
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/security/config" with "{}" json file in the "security_configuration" '
                                  'directory'.format("delete_security_configurations_request_success.json"))
            if int(context.response.status_code) != 200:
                logging.warning("Security configurations are not deleted successfully. Please delete it manually.")
            context.execute_steps('when I send a "GET" request to the endpoint "/security/config"')
            response_json = context.response_json
            if ("properties" in response_json and "domainSettings" in response_json["properties"] and
                    "ipSettings" in response_json["properties"] and "ips" in response_json["properties"]["ipSettings"]):
                if len(response_json["properties"]["domainSettings"]["domains"]) or len(
                        response_json["properties"]["ipSettings"]["ips"]):
                    logging.warning("Security configurations are not deleted successfully. Please delete it manually.")
            else:
                logging.warning("There are few parameters missing in the response of GET /security/config endpoint. "
                                "Please check manually if the security configurations are deleted successfully.")
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def create_connection_backend(context, connection_type="sql"):
    """ Fixture to create an EHR connection using backend API and delete it in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.service_ai_gateway_base_url
        if connection_type == "sql":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/connection-manager/api/v1/connections" with "{}" json file in the '
                                  '"connection_manager_service" directory'
                                  .format("post_connections_request_success.json"))
        elif connection_type == "smb":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/connection-manager/api/v1/connections" '
                                  'with "{}" json file in the "connection_manager_service" directory'
                                  .format("post_smb_connection_request_success.json"))
        elif connection_type == "api_oath2":
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/connection-manager/api/v1/connections" '
                                  'with "{}" json file in the "connection_manager_service" directory'
                                  .format("post_connections_request_api_oath2_client_credential_success.json"))
        else:
            raise NotImplementedError('Method is not implemented for connection type - {}'.format(connection_type))
        response_json = context.response_json
        if connection_type == "api_oath2" and "failed with status 429" in str(response_json).lower():
            time.sleep(APIRetry.ONE_MINUTE_RETRY_DELAY)
            raise AssertionError("Failed to create connection using backend API. "
                                 "Response status Code: {}".format(context.response.status_code))
        assert int(context.response.status_code) == 201, \
            ("Failed to create connection using backend API. "
             "Response status Code: {}".format(context.response.status_code))
        assert "id" in response_json, "Connection ID is not found in the response of connection creation API."
        context.connection_id = response_json.get("id")
        logging.info("{} Connection is created successfully with id {}".format(connection_type, context.connection_id))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.service_ai_gateway_base_url
            if hasattr(context, "connection_id"):
                context.execute_steps('when I send a "DELETE" request to the endpoint '
                                      '"/connection-manager/api/v1/connections/{}"'.format(context.connection_id))
                if int(context.response.status_code) != 204:
                    logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                                    "scenario. If that is not the case, please delete it manually."
                                    .format(context.connection_id))
                else:
                    logging.info("Connection {} is deleted successfully".format(context.connection_id))
            # Delete stale connection if it still exists
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/data/api/v1/data/indices/connections/search" with "{}" json file in the '
                                  '"gateway_service" directory'.format("get_stale_connections.json"))
            response_json = context.response_json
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
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def create_multiple_connections_backend(context, number_of_connections=1):
    """ Fixture to create multiple EHR connections using backend API and delete those in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.service_ai_gateway_base_url
        context.connection_ids = []
        for _ in range(number_of_connections):
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/connection-manager/api/v1/connections" with "{}" '
                                  'json file in the "connection_manager_service" directory'
                                  .format("post_connections_request_success.json"))
            assert int(context.response.status_code) == 201, \
                ("Failed to create connection using backend API. "
                 "Status Code: {}".format(context.response.status_code))
            response_json = context.response_json
            assert "id" in response_json, \
                "Connection ID is not found in the response of connection creation API."
            context.connection_ids.append(response_json.get("id"))
        logging.info("Connections are created successfully with ids {}".format(str(context.connection_ids)))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.service_ai_gateway_base_url
            if hasattr(context, "connection_ids"):
                for connection_id in context.connection_ids:
                    context.execute_steps('when I send a "DELETE" request to the endpoint '
                                          '"/connection-manager/api/v1/connections/{}"'.format(connection_id))
                    if int(context.response.status_code) != 204:
                        logging.warning("Connection {} is not deleted successfully. It may have already deleted by "
                                        "the scenario. If that is not the case, please delete it manually."
                                        .format(connection_id))
                    else:
                        logging.info("Connection {} is deleted successfully".format(connection_id))
            # Delete stale connection if it still exists
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/data/api/v1/data/indices/connections/search" with "{}" json file in the '
                                  '"gateway_service" directory'.format("get_stale_connections.json"))
            response_json = context.response_json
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
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def create_errored_connection_incorrect_password_with_gateway(context):
    """ Fixture to create a connection with incorrect password using Gateway service's backend endpoint
    and delete it in the finally call. """
    try:
        context.execute_steps('when I send a "POST" request to the endpoint "/connection-manager/api/v1/connections" '
                              'with "{}" json file in the "connection_manager_service" directory'
                              .format("post_connections_request_incorrect_password.json"))
        response_json = context.response_json
        assert "id" in response_json, "Connection ID is not found in the response of connection creation API."
        context.connection_id = response_json.get("id")
        logging.info("Errored Connection with incorrect password is created successfully with id {}"
                     .format(context.connection_id))
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            if hasattr(context, "connection_id"):
                context.execute_steps('when I send a "DELETE" request to the endpoint '
                                      '"/connection-manager/api/v1/connections/{}"'.format(context.connection_id))
                if int(context.response.status_code) != 204:
                    logging.warning("Connection {} is not deleted successfully. It may have already deleted by the "
                                    "scenario. If that is not the case, please delete it manually."
                                    .format(context.connection_id))
                else:
                    logging.info("Connection {} is deleted successfully".format(context.connection_id))
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def update_default_role_for_microsoft_login(context, role):
    """ Fixture to update the default role for the Microsoft login and reset it in the finally call. """
    default_role = None
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "GET" request to the endpoint "/auth/microsoft"')
        response_json = context.response_json
        default_role = response_json.get("default_role_id", "role_admin")
        json_data = {"default_role_id": role}
        send_request(context=context, end_point_name="/auth/microsoft",
                     json_payload=json_data, http_method="PUT")
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.env_base_url  # Ensure we are using the main base URL
            json_data = {"default_role_id": default_role}
            send_request(context=context, end_point_name="/auth/microsoft",
                         json_payload=json_data, http_method="PUT")
            if int(context.response.status_code) != 200:
                logging.warning("Default role for Microsoft login is not reset. Please reset in manually to {} role"
                                .format(default_role))
            else:
                logging.info("Default role for Microsoft login is reset to {} role".format(default_role))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def get_default_authentication_configurations_for_microsoft_login(context):
    """ Fixture to get the default authentication configurations for the Microsoft login. """
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "GET" request to the endpoint "/auth/microsoft"')
        context.default_auth_config_microsoft = context.response_json
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def update_default_role_for_email_login(context, role):
    """ Fixture to update the default role for the Email login and reset it in the finally call. """
    default_role = None
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "GET" request to the endpoint "/auth/email"')
        response_json = context.response_json
        default_role = response_json.get("default_role_id", "role_admin")
        json_data = {"default_role_id": role}
        send_request(context=context, end_point_name="/auth/email",
                     json_payload=json_data, http_method="PUT")
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.env_base_url  # Ensure we are using the main base URL
            json_data = {"default_role_id": default_role}
            send_request(context=context, end_point_name="/auth/email",
                         json_payload=json_data, http_method="PUT")
            if int(context.response.status_code) != 200:
                logging.warning("Default role for Email login is not reset. Please reset in manually to {} role"
                                .format(default_role))
            else:
                logging.info("Default role for Email login is reset to {} role".format(default_role))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def get_default_authentication_configurations_for_email_login(context):
    """ Fixture to get the default authentication configurations for the Email login. """
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        context.execute_steps('when I send a "GET" request to the endpoint "/auth/email"')
        context.default_auth_config_email = context.response_json
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


def set_authentication_status(context, auth_type, status="active"):
    """ Method to update the authentication status. """
    try:
        if auth_type not in ["email", "microsoft"]:
            raise NotImplementedError('Step is not implemented for authentication type - {}'.format(auth_type))
        if status not in ["active", "inactive"]:
            raise NotImplementedError('Step is not implemented for authentication status - {}. '
                                      'Supported status are either active or inactive.'.format(auth_type))
        json_data = {"active": False} if status == "inactive" else {"active": True}
        send_request(context=context, end_point_name="/auth/{}".format(auth_type),
                     json_payload=json_data, http_method="PUT")
        if int(context.response.status_code) != 200:
            raise AssertionError("Failure in updating status of authentication method {} to {}"
                                 .format(auth_type, status))
        else:
            logging.info("{} authentication method is updated to successfully. New status is {}"
                         .format(auth_type, status))
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def update_authentication_status(context, auth_type, status="active"):
    """ Fixture to update status of an authentication method as per the status supplied,
        and activate the same in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        set_authentication_status(context, auth_type, status)
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.env_base_url  # Ensure we are using the main base URL
            set_authentication_status(context, auth_type, "active")
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def activate_email_and_microsoft_authentication_methods(context):
    """ Fixture to activate email and microsoft authentication methods,
        and re-activate the same in the finally call. """
    try:
        set_authentication_status(context, "email", "active")
        set_authentication_status(context, "microsoft", "active")
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            set_authentication_status(context, "email", "active")
            set_authentication_status(context, "microsoft", "active")
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def get_claims_by_date_range(context):
    """ Fixture to create an organization with mock claims, get claims for a specific date range and organization 
        and delete the organization in the finally call. """
    try:
        use_fixture(organization_with_mock_claims, context)
        (context.global_variables["claims_by_date_range_start_date"],
         context.global_variables["claims_by_date_range_end_date"],
         context.global_variables["claims_by_date_range_organization_id"]) = None, None, None
        json_data = load_test_data(test_data_dir="claims",
                                   json_file_name="post_claims_request_basic_date_range_success.json")
        json_data["organizationIds"] = [context.organization_id]
        send_request(context=context, end_point_name="/claims", json_payload=json_data, http_method="POST")
        response_json = context.response_json
        if "docs" not in response_json or not response_json["docs"]:
            raise AssertionError("No claims found for the organization {}. Hence, skipping to determine date range "
                                 "for claims.".format(context.organization_id))
        context.global_variables["claims_by_date_range_start_date"] = (
            response_json["docs"][0].get("source_modified_at", "").split("T"))[0]
        context.global_variables["claims_by_date_range_end_date"] = (
                datetime.strptime(context.global_variables["claims_by_date_range_start_date"], "%Y-%m-%d").
                replace(tzinfo=timezone.utc) +
                timedelta(days=30)).strftime("%Y-%m-%d")
        context.global_variables["claims_by_date_range_organization_id"] = context.organization_id
        json_data["dateRange"]["start"] = context.global_variables["claims_by_date_range_start_date"]
        json_data["dateRange"]["end"] = context.global_variables["claims_by_date_range_end_date"]
        json_data["organizationIds"] = [context.global_variables["claims_by_date_range_organization_id"]]
        json_data["pageSize"] = 1000
        send_request(context=context, end_point_name="/claims", json_payload=json_data, http_method="POST")
        json_response = context.response_json
        if "docs" not in json_response or not len(json_response["docs"]) > 1:
            logging.info("Sufficient claims not found for the specified date range of an organization {}"
                         .format(context.global_variables["claims_by_date_range_organization_id"]))
            (context.global_variables["claims_by_date_range_start_date"],
             context.global_variables["claims_by_date_range_end_date"],
             context.global_variables["claims_by_date_range_organization_id"]) = None, None, None
        else:
            logging.info("Claims found for the organization {} with date range {} to {}."
                         .format(context.global_variables["claims_by_date_range_organization_id"],
                                 context.global_variables["claims_by_date_range_start_date"],
                                 context.global_variables["claims_by_date_range_end_date"]))
        if (not context.global_variables.get("claims_by_date_range_start_date") or
                not context.global_variables.get("claims_by_date_range_end_date") or
                not context.global_variables.get("claims_by_date_range_organization_id")):
            raise AssertionError("Failed to determine date range and organization for claims.")
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def get_kpi_value_by_operation(context, kpi_name, operation="sum"):
    """ Fixture create an organization with mock claims, get KPI value by operation for claims within 
        a date range and organization, and delete the organization in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.env_base_url  # Ensure we are using the main base URL
        use_fixture(get_claims_by_date_range, context)
        json_data = {"dateRange": {"start": context.global_variables["claims_by_date_range_start_date"],
                                   "end": context.global_variables["claims_by_date_range_end_date"]},
                     "organizationIds": [context.global_variables["claims_by_date_range_organization_id"]],
                     "operation": operation}
        if operation == "default":
            json_data.pop("operation")
        send_request(context=context, end_point_name="/kpi/{}".format(kpi_name),
                     json_payload=json_data, http_method="POST")
        json_response = context.response_json
        context.kpi_value = json_response.get("currentValue", {}).get("value", 0)
        if not context.kpi_value:
            raise AssertionError("Failed to retrieve KPI value for {} with {} operation.".format(kpi_name, operation))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def delayed_assertion(context):
    """ Fixture to raise all assertion errors at the end of scenario. """
    context.failures = []
    yield
    if context.failures:
        assertion_messages = "\n".join(context.failures)
        raise AssertionError("The scenario is failed with errors: \n{}".format(assertion_messages))


@fixture
def create_mcp_tool(context, tool_type="api"):
    """ Fixture to create an organization and create MCP tool for it using backend API 
        and delete the mcp tool and organization in the finally call. """
    try:
        use_fixture(create_organization, context)
        service_base_url = context.base_url
        context.base_url = context.service_ai_mcp_tools_manager_base_url
        json_data = load_test_data(test_data_dir="mcp_tools_manager_service",
                                   json_file_name="post_tools_request_{}_mock_data.json".format(tool_type))
        json_data["connection_id"] = context.connection_id
        json_data["name"] = json_data["name"].replace(
            "<unique_string>", generate_random_string(6, is_build_prefix=True, behave_context=context))
        send_request(context=context, end_point_name="/api/v1/tools", json_payload=json_data,
                     http_method="POST")
        response_json = context.response_json
        assert "id" in response_json, \
            ('Failed to create a tool to update. Response status code : {}'.format(context.response.status_code))
        context.tool_id = response_json.get("id")
        context.tool_name = response_json.get("name")
        context.mcp_tool_details = response_json
        logging.info("{} tool {} is created successfully with id {}".format(tool_type, context.tool_name,
                                                                            context.tool_id))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.service_ai_mcp_tools_manager_base_url
            if hasattr(context, "tool_id"):
                context.execute_steps('when I send a "DELETE" request to the endpoint '
                                      '"/api/v1/tools/{}"'.format(context.tool_id))
                if int(context.response.status_code) != 200:
                    logging.warning("Tool {} is not deleted successfully. It may have already deleted by the "
                                    "scenario. If that is not the case, please delete it manually."
                                    .format(context.tool_id))
                else:
                    logging.info("Tool {} is deleted successfully".format(context.tool_id))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def get_mcp_tools(context):
    """ Fixture to get list of tools. """
    try:
        service_base_url = context.base_url
        context.base_url = context.service_ai_mcp_tools_manager_base_url
        context.execute_steps('when I send a "GET" request to the endpoint "/api/v1/tools"')
        response_json = context.response_json
        assert "tools" in response_json and isinstance(response_json["tools"], list), \
            'Failed to get the list of tools. Response status code: {}'.format(context.response.status_code)
        context.existing_tool_id_list = [tool["id"] for tool in response_json["tools"]]
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def get_tools_and_create_mcp_tool(context, tool_type="api"):
    """ Fixture to get list of tools, create an organization, create MCP tool for it using backend API and 
        delete the mcp tool and organization in the finally call. """
    try:
        use_fixture(get_mcp_tools, context)
        use_fixture(create_organization, context)
        service_base_url = context.base_url
        context.base_url = context.service_ai_mcp_tools_manager_base_url
        json_data = load_test_data(test_data_dir="mcp_tools_manager_service",
                                   json_file_name="post_tools_request_{}_mock_data.json".format(tool_type))
        json_data["connection_id"] = context.connection_id
        json_data["name"] = json_data["name"].replace(
            "<unique_string>", generate_random_string(6, is_build_prefix=True, behave_context=context))
        send_request(context=context, end_point_name="/api/v1/tools", json_payload=json_data,
                     http_method="POST")
        response_json = context.response_json
        assert "id" in response_json, \
            ('Failed to create a tool. Response status code : {}'.format(context.response.status_code))
        context.mcp_tool_id = response_json.get("id")
        context.mcp_tool_name = response_json.get("name")
        logging.info("{} tool {} is created successfully with id {}".format(tool_type, context.mcp_tool_name,
                                                                            context.mcp_tool_id))
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.service_ai_mcp_tools_manager_base_url
            if hasattr(context, "mcp_tool_id"):
                context.execute_steps('when I send a "DELETE" request to the endpoint '
                                      '"/api/v1/tools/{}"'.format(context.mcp_tool_id))
                if int(context.response.status_code) != 200:
                    logging.warning("Tool {} is not deleted successfully. It may have already deleted by the "
                                    "scenario. If that is not the case, please delete it manually."
                                    .format(context.mcp_tool_id))
                else:
                    logging.info("Tool {} is deleted successfully".format(context.mcp_tool_id))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def update_mcp_tool(context, tool_type="api", update_type="api_tool"):
    """ Fixture to create an organization, create an MCP tool for it using backend API, update the MCP tool details 
        and delete the mcp tool and organization in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.service_ai_mcp_tools_manager_base_url
        use_fixture(create_mcp_tool, context, tool_type=tool_type)
        json_data = load_test_data(test_data_dir="mcp_tools_manager_service",
                                   json_file_name="put_tools_request_valid_payload_{}.json".format(update_type))
        json_data["connection_id"] = context.connection_id
        updated_name = json_data["name"].replace(
            "<unique_string>", generate_random_string(6, is_build_prefix=True, behave_context=context))
        json_data["name"] = updated_name
        send_request(context=context, end_point_name="/api/v1/tools/{}".format(context.tool_id),
                     json_payload=json_data, http_method="PUT")
        response_json = context.response_json
        assert "id" in response_json, \
            ('Failed to update the tool. Response status code : {}'.format(context.response.status_code))
        context.updated_tool_name = response_json.get("name")
        context.tool_details = response_json
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def create_invalid_mcp_tool(context):
    """ Fixture to create an organization and try to create invalid MCP tool for it using backend API 
        and delete the organization in the finally call. """
    try:
        use_fixture(create_organization, context)
        service_base_url = context.base_url
        context.base_url = context.service_ai_mcp_tools_manager_base_url
        json_data = load_test_data(test_data_dir="mcp_tools_manager_service",
                                   json_file_name="post_tools_request_bulk.json")
        mcp_tool_name_list = []
        for tool_details in json_data:
            tool_details["connection_id"] = context.connection_id
            tool_details["name"] = tool_details["name"].replace(
                "<unique_string>", generate_random_string(6, is_build_prefix=True, behave_context=context))
            mcp_tool_name_list.append(tool_details["name"])
        send_request(context=context, end_point_name="/api/v1/tools", json_payload=json_data,
                     http_method="POST")
        if int(context.response.status_code) != 422:
            logging.warning("MCP tools are created in bulk. Please delete these {} tools manually. " \
                            "Response status code : {}".format(str(mcp_tool_name_list), context.response.status_code))
        context.mcp_tools_bulk_name_list = mcp_tool_name_list
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def update_data_mcp_tool_invalid_payload(context, tool_type="api", is_existing=True):
    """ Fixture to create an organization and create MCP tool for it using backend API, try to update the MCP tool 
        details with invalid payload and delete the organization in the finally call. """
    try:
        service_base_url = context.base_url
        context.base_url = context.service_ai_mcp_tools_manager_base_url
        if is_existing:
            use_fixture(create_mcp_tool, context, tool_type=tool_type)
        else:
            use_fixture(create_organization, context)
        json_data = load_test_data(test_data_dir="mcp_tools_manager_service",
                                   json_file_name="put_tools_request_bulk.json")
        mcp_tool_name_list = []
        for tool_details in json_data:
            tool_details["connection_id"] = context.connection_id
            tool_details["name"] = tool_details["name"].replace(
                "<unique_string>", generate_random_string(6, is_build_prefix=True, behave_context=context))
            mcp_tool_name_list.append(tool_details["name"])
        tool_id = "tool_automation_{}".format(generate_random_string(6)) if not is_existing else context.tool_id
        send_request(context=context, end_point_name="/api/v1/tools/{}".format(tool_id), json_payload=json_data,
                     http_method="PUT")
        if int(context.response.status_code) != 422:
            logging.warning("MCP tools details are updated in bulk. Please delete the MCP tool {} manually. "
                            "Response status code : {}".format(tool_id, context.response.status_code))
        context.mcp_tools_bulk_name_list = mcp_tool_name_list
        context.base_url = service_base_url  # Restore the original base URL
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


def wait_until_backend_pipeline_completed(context):
    """ Method to wait until backend pipeline(e.g. build_corpus/icd10_collection/cms_coverage) have completed its 
        execution. """
    try:
        service_base_url = context.base_url
        context.base_url = context.service_ai_gateway_base_url
        for _ in range(APIRetry.MAX_ES_RETRIES):
            context.execute_steps('when I send a "POST" request to the endpoint '
                                  '"/data/api/v1/data/indices/executions/search" with "{}" json file in the '
                                  '"gateway_service" directory'.format("get_running_system_executions.json"))
            assert context.response.status_code == 200, \
                ("Failed to execute the POST request to /data/api/v1/data/indices/executions/search endpoint to get "
                 "executions with 'system' organization_id and in running state. "
                 "Response status Code: {}".format(context.response.status_code))
            json_response = context.response_json
            if "hits" in json_response and json_response["hits"]["total"]["value"] == 0:
                logging.info("Backend pipeline is ready to be executed.")
                break
            else:
                execution_ids = [execution["_id"] for execution in json_response["hits"]["hits"]]
                logging.info("Backend pipeline is currently running with execution IDs: {}".format(str(execution_ids)))
            time.sleep(APIRetry.MID_RETRY_DELAY)
        else:
            raise AssertionError("Backend pipeline have not completed its execution even after waiting for {} seconds."
                                 .format(APIRetry.MAX_ES_RETRIES * APIRetry.MID_RETRY_DELAY))
        context.base_url = service_base_url  # Restore the original base URL
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))


@fixture
def wait_until_no_backend_pipelines_running_and_build_corpus_execution_completed(context):
    """ Fixture to wait until backend pipelines(e.g. build_corpus/icd10_collection/cms_coverage) have completed its 
        execution, and wait until build corpus execution is completed in the finally call. """
    try:
        wait_until_backend_pipeline_completed(context)
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.service_ai_gateway_base_url
            # Wait until build corpus execution is completed, if launched
            if "build_corpus_execution_id" in context.global_variables:
                for _ in range(APIRetry.MAX_ES_RETRIES):
                    context.execute_steps('when I send a "GET" request to the endpoint '
                                          '"/data/api/v1/data/indices/executions/docs/{}"'
                                          .format(context.global_variables["build_corpus_execution_id"]))
                    response_json = context.response_json
                    if int(context.response.status_code) != 200:
                        logging.warning("Failed to get execution details by using the "
                                        "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint")
                    if not (response_json.get("properties")):
                        logging.warning("Properties is not found or it is empty in the response of "
                                        "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint for "
                                        "valid execution ID.")
                    if "status" not in response_json["properties"]:
                        logging.warning("Execution status is not found in the response of "
                                        "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint for "
                                        "valid execution ID.")
                    if response_json["properties"]["status"] == "success":
                        logging.info("Build Corpus execution is completed.")
                        break
                    else:
                        time.sleep(APIRetry.MID_RETRY_DELAY)
                else:
                    logging.warning("Build Corpus Execution ID {} is not in success state.".format(context.execution_id))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def wait_until_no_backend_pipelines_running_and_icd_execution_completed(context):
    """ Fixture to wait until backend pipelines(e.g. build_corpus/icd10_collection/cms_coverage) have completed its 
        execution, and wait until ICD10 collection execution is completed in the finally call. """
    try:
        wait_until_backend_pipeline_completed(context)
        yield
    except Exception as hook_error:
        logging.error("An error occurred {}".format(hook_error))
    finally:
        try:
            service_base_url = context.base_url
            context.base_url = context.service_ai_gateway_base_url
            # Wait until ICD10 collection execution is completed, if launched
            if "icd_execution_id" in context.global_variables:
                for _ in range(APIRetry.MAX_ES_RETRIES):
                    context.execute_steps('when I send a "GET" request to the endpoint '
                                          '"/data/api/v1/data/indices/executions/docs/{}"'
                                          .format(context.global_variables["icd_execution_id"]))
                    response_json = context.response_json
                    if int(context.response.status_code) != 200:
                        logging.warning("Failed to get execution details by using the "
                                        "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint")
                    if not (response_json.get("properties")):
                        logging.warning("Properties is not found or it is empty in the response of "
                                        "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint for "
                                        "valid execution ID.")
                    if "status" not in response_json["properties"]:
                        logging.warning("Execution status is not found in the response of "
                                        "GET /data/api/v1/data/indices/executions/docs/<execution_id> endpoint for "
                                        "valid execution ID.")
                    if response_json["properties"]["status"] == "success":
                        logging.info("ICD10 collection execution is completed.")
                        break
                    else:
                        time.sleep(APIRetry.MID_RETRY_DELAY)
                else:
                    logging.warning("ICD10 Execution ID {} is not in success state.".format(context.execution_id))
            context.base_url = service_base_url  # Restore the original base URL
        except Exception as hook_error:
            logging.warning("An error occurred {}".format(hook_error))


@fixture
def athena_connection_wait(context):
    """ Fixture to wait for a few seconds in case of Athena connection is throwing 429 to avoid unwanted failures. """
    try:
        yield
    finally:
        response_json = context.response_json
        if "failed with status 429" in str(response_json).lower():
            time.sleep(APIRetry.ONE_MINUTE_RETRY_DELAY)


def before_tag(context, tag):
    if "create_user_account" in tag:
        use_fixture(create_user_account, context)
    if "create_admin_user_account" in tag:
        use_fixture(create_admin_user_account, context)
    if "create_organization" in tag:
        use_fixture(create_organization, context, "success")
    if "delayed_assertion" in tag:
        use_fixture(delayed_assertion, context)
    if "security_configuration" in tag:
        use_fixture(security_configuration, context)
    if "active_domain_security_configuration" in tag:
        use_fixture(security_configuration, context, active_domain=True)
    if "create_multiple_user_accounts" in tag:
        use_fixture(create_multiple_user_accounts, context, number_of_users=3)
    if "create_connection_backend" in tag:
        use_fixture(create_connection_backend, context, connection_type="sql")
    if "create_smb_connection_backend" in tag:
        use_fixture(create_connection_backend, context, connection_type="smb")
    if "create_api_oath2_connection_backend" in tag:
        use_fixture(create_connection_backend, context, connection_type="api_oath2")
    if "create_multiple_connections_backend" in tag:
        use_fixture(create_multiple_connections_backend, context, number_of_connections=22)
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
    if "create_api_oath2_connection_organization" in tag:
        use_fixture(create_organization, context, "api_oath2_success")
    if "create_errored_api_connection_organization_incorrect_client_id" in tag:
        use_fixture(create_organization, context, "api_oath2_incorrect_client_id")
    if "create_errored_api_connection_organization_incorrect_client_secret" in tag:
        use_fixture(create_organization, context, "api_oath2_incorrect_client_secret")
    if "create_errored_connection_incorrect_password_with_gateway" in tag:
        use_fixture(create_errored_connection_incorrect_password_with_gateway, context)
    if "add_organization_and_enable_claim_notes" in tag:
        use_fixture(create_organization_and_update_claim_notes, context, claim_notes_status=True)
    if "add_organization_and_disable_claim_notes" in tag:
        use_fixture(create_organization_and_update_claim_notes, context, claim_notes_status=False)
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
    if "set_default_role_for_email_login_to_admin" in tag:
        use_fixture(update_default_role_for_email_login, context, role="role_admin")
    if "set_default_role_for_email_login_to_contributor" in tag:
        use_fixture(update_default_role_for_email_login, context, role="role_contributor")
    if "set_default_role_for_email_login_to_viewer" in tag:
        use_fixture(update_default_role_for_email_login, context, role="role_viewer")
    if "set_default_role_for_email_login_to_no_access" in tag:
        use_fixture(update_default_role_for_email_login, context, role="role_no_access")
    if "get_default_authentication_configurations_for_email_login" in tag:
        use_fixture(get_default_authentication_configurations_for_email_login, context)
    if "create_no_access_user_account" in tag:
        use_fixture(create_user_account, context, role="no_access")
    if "create_contributor_user_account" in tag:
        use_fixture(create_user_account, context, role="contributor")
    if "create_viewer_user_account" in tag:
        use_fixture(create_user_account, context, role="viewer")
    if "email_authentication_status_active" in tag:
        use_fixture(update_authentication_status, context, auth_type="email", status="active")
    if "microsoft_authentication_status_active" in tag:
        use_fixture(update_authentication_status, context, auth_type="microsoft", status="active")
    if "email_authentication_status_inactive" in tag:
        use_fixture(update_authentication_status, context, auth_type="email", status="inactive")
    if "microsoft_authentication_status_inactive" in tag:
        use_fixture(update_authentication_status, context, auth_type="microsoft", status="inactive")
    if "activate_email_and_microsoft_authentication" in tag:
        use_fixture(activate_email_and_microsoft_authentication_methods, context)
    if "get_summation_of_revenue_recollection_rate_kpi" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="revenue_recollection_rate", operation="sum")
    if "get_average_of_revenue_recollection_rate_kpi" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="revenue_recollection_rate", operation="avg")
    if "get_revenue_recollection_rate_kpi_without_operation" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="revenue_recollection_rate", operation="default")
    if "get_summation_of_accounts_receivable_kpi" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="accounts_receivable", operation="sum")
    if "get_average_of_accounts_receivable_kpi" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="accounts_receivable", operation="avg")
    if "get_accounts_receivable_kpi_without_operation" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="accounts_receivable", operation="default")
    if "get_summation_of_write_off_ratio_kpi" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="write_off_ratio", operation="sum")
    if "get_average_of_write_off_ratio_kpi" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="write_off_ratio", operation="avg")
    if "get_write_off_ratio_kpi_without_operation" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="write_off_ratio", operation="default")
    if "get_summation_of_potential_revenue_kpi" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="potential_revenue", operation="sum")
    if "get_average_of_potential_revenue_kpi" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="potential_revenue", operation="avg")
    if "get_potential_revenue_kpi_without_operation" in tag:
        use_fixture(get_kpi_value_by_operation, context, kpi_name="potential_revenue", operation="default")
    if "get_claims_by_date_range" in tag:
        use_fixture(get_claims_by_date_range, context)
    if "create_api_mcp_tool" in tag:
        use_fixture(create_mcp_tool, context, tool_type="api")
    if "create_api_dynamic_mcp_tool" in tag:
        use_fixture(create_mcp_tool, context, tool_type="api_dynamic")
    if "create_api_empty_value_dynamic_mcp_tool" in tag:
        use_fixture(create_mcp_tool, context, tool_type="api_empty_value_dynamic")
    if "create_database_mcp_tool" in tag:
        use_fixture(create_mcp_tool, context, tool_type="database")
    if "create_database_dynamic_mcp_tool" in tag:
        use_fixture(create_mcp_tool, context, tool_type="database_dynamic")
    if "create_database_empty_value_dynamic_mcp_tool" in tag:
        use_fixture(create_mcp_tool, context, tool_type="database_empty_value_dynamic")
    if "update_api_mcp_tool" in tag:
        use_fixture(update_mcp_tool, context, tool_type="api", update_type="api_tool")
    if "update_database_mcp_tool" in tag:
        use_fixture(update_mcp_tool, context, tool_type="database", update_type="database_tool")
    if "partially_update_mcp_tool_api" in tag:
        use_fixture(update_mcp_tool, context, tool_type="api", update_type="api_without_param_body_field")
    if "partially_update_mcp_tool_database" in tag:
        use_fixture(update_mcp_tool, context, tool_type="database", update_type="database_without_where_clause")
    if "get_tools_and_create_mcp_api_tool" in tag:
        use_fixture(get_tools_and_create_mcp_tool, context, tool_type="api")
    if "get_tools_and_create_mcp_database_tool" in tag:
        use_fixture(get_tools_and_create_mcp_tool, context, tool_type="database")
    if "create_invalid_mcp_tool" in tag:
        use_fixture(create_invalid_mcp_tool, context)
    if "update_existing_mcp_tool_invalid" in tag:
        use_fixture(update_data_mcp_tool_invalid_payload, context, tool_type="api", is_existing=True)
    if "upsert_mcp_tool_invalid" in tag:
        use_fixture(update_data_mcp_tool_invalid_payload, context, tool_type="api", is_existing=False)
    if "organization_with_mock_claims" in tag:
        use_fixture(organization_with_mock_claims, context)
    if "create_internal_user_account_for_domain_restriction" in tag:
        use_fixture(create_internal_user_account, context, role="viewer", domain_restriction=True)
    if "organization_with_execution" in tag:
        use_fixture(organization_with_execution, context)
    if "pull_claims_denied_claims_enqueue_organization_id_endpoint" in tag:
        use_fixture(pull_claims_denied_claims_enqueue_organization_id_endpoint, context)
    if "two_organizations_with_mock_claims" in tag:
        use_fixture(multiple_organizations_with_mock_claims, context, number_of_organizations=2)
    if "pull_claims_denied_claims_and_delete_organization" in tag:
        use_fixture(pull_claims_denied_claims_and_delete_organization, context)
    if "organization_with_interrupted_execution" in tag:
        use_fixture(organization_with_interrupted_execution, context)
    if "organization_with_wait_for_interrupted_execution" in tag:
        use_fixture(organization_with_wait_for_interrupted_execution, context)
    if "organization_with_restarted_execution" in tag:
        use_fixture(organization_with_restarted_execution, context)
    if "wait_till_build_corpus_ready" in tag:
        use_fixture(wait_until_no_backend_pipelines_running_and_build_corpus_execution_completed, context)
    if "wait_till_icd_ready" in tag:
        use_fixture(wait_until_no_backend_pipelines_running_and_icd_execution_completed, context)
    if "athena_connection_wait" in tag:
        use_fixture(athena_connection_wait, context)
    if "pull_athena_claims_denied_claims_enqueue_organization_id_endpoint" in tag:
        use_fixture(pull_claims_denied_claims_enqueue_organization_id_endpoint, context, is_athena_organization=True)


def before_feature(context, feature) -> None:
    """ Map feature tags to fixture tags. """
    context.global_variables = {}
    for scenario in feature.walk_scenarios():
        if "retry_on_failure" in scenario.effective_tags:
            # Retries up to 3 times in case of failure
            patch_scenario_with_autoretry(scenario, max_attempts=3)
    if feature.tags:
        if "unauthorized.requests" in feature.tags:
            use_fixture(unauthorized_requests, context)
        elif "ai.claim.service" in feature.tags:
            use_fixture(service_ai_claim, context)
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
        if "pulled_claim_denied_claims_enqueue_organization_id_endpoint" in feature.tags:
            use_fixture(pull_claims_denied_claims_enqueue_organization_id_endpoint, context)
