# !/usr/bin/python3
"""
Common steps for API test-cases.
"""
import json

from behave import then, when
from jsonschema import validate
from jsonschema.exceptions import ValidationError

from helpers.api_requests import send_request
from helpers.date_string import generate_date_time_string
from helpers.json_utility import load_test_data, load_json_schema
from helpers.random_string import generate_random_string


def set_value(data_dict, name, new_value) -> dict:
    if isinstance(new_value, str):
        data_dict_str = json.dumps(data_dict)
        data_dict_str = data_dict_str.replace(name, str(new_value))
        data_dict = json.loads(data_dict_str)
    elif isinstance(new_value, int):
        for dict_key, dict_value in data_dict.items():
            if isinstance(dict_value, dict):
                data_dict[dict_key] = set_value(dict_value, name, new_value)
            if isinstance(dict_value, list):
                for dict_value_itr, dict_value_v in enumerate(dict_value):
                    if isinstance(dict_value_v, dict):
                        data_dict[dict_key][dict_value_itr] = set_value(dict_value_v, name, new_value)
                    else:
                        if name == str(dict_value_v):
                            data_dict[dict_key][dict_value_itr] = new_value
        for key_name, old_value in data_dict.items():
            if name == str(old_value):
                data_dict[key_name] = new_value
                break
    return data_dict


def set_unique_string(context, data_dict) -> dict:
    if hasattr(context, "build_id") and context.build_id is not None and context.build_id != "build0":
        new_value = generate_random_string(6, is_build_prefix=True, behave_context=context)
    else:
        new_value = generate_random_string(6)
    for dict_key, dict_value in data_dict.items():
        if isinstance(dict_value, dict):
            data_dict[dict_key] = set_unique_string(context, dict_value)
    for key_name, old_value in data_dict.items():
        if "<unique_string>" in str(old_value):
            if isinstance(old_value, str):
                data_dict[key_name] = old_value.replace("<unique_string>", new_value)
            if isinstance(old_value, list):
                for old_value_itr, old_value_v in enumerate(old_value):
                    if isinstance(old_value_v, dict):
                        data_dict[key_name][old_value_itr] = set_unique_string(context, old_value_v)
                    else:
                        if "<unique_string>" in str(old_value_v):
                            data_dict[key_name][old_value_itr] = old_value_v.replace("<unique_string>", new_value)
    return data_dict


def set_random_string(data_dict) -> dict:
    for dict_key, dict_value in data_dict.items():
        if isinstance(dict_value, dict):
            data_dict[dict_key] = set_random_string(dict_value)
    for key_name, old_value in data_dict.items():
        if "<random_string>" in str(old_value):
            if isinstance(old_value, str):
                data_dict[key_name] = old_value.replace("<random_string>", generate_random_string(6))
            if isinstance(old_value, list):
                for old_value_itr, old_value_v in enumerate(old_value):
                    if isinstance(old_value_v, dict):
                        data_dict[key_name][old_value_itr] = set_random_string(old_value_v)
                    else:
                        if "<random_string>" in str(old_value_v):
                            data_dict[key_name][old_value_itr] = old_value_v.replace("<random_string>",
                                                                                     generate_random_string(6))
    return data_dict


def set_unique_date(data_dict) -> dict:
    for dict_key, dict_value in data_dict.items():
        if isinstance(dict_value, dict):
            data_dict[dict_key] = set_unique_date(dict_value)
    for key_name, old_value in data_dict.items():
        if "<unique_date>" in str(old_value):
            if isinstance(old_value, str):
                data_dict[key_name] = old_value.replace("<unique_date>", generate_date_time_string())
            if isinstance(old_value, list):
                for old_value_itr, old_value_v in enumerate(old_value):
                    if "<unique_date>" in str(old_value_v):
                        data_dict[key_name][old_value_itr] = old_value_v.replace("<unique_date>",
                                                                                 generate_date_time_string())
    return data_dict


def set_existing_string(data_dict, existing_value) -> dict:
    for dict_key, dict_value in data_dict.items():
        if isinstance(dict_value, dict):
            data_dict[dict_key] = set_existing_string(dict_value, existing_value)
    for key_name, old_value in data_dict.items():
        if "<existing_string>" in str(old_value):
            if isinstance(old_value, str):
                data_dict[key_name] = old_value.replace("<existing_string>", existing_value)
                break
            if isinstance(old_value, list):
                for old_value_itr, old_value_v in enumerate(old_value):
                    if "<existing_string>" in str(old_value_v):
                        data_dict[key_name][old_value_itr] = old_value_v.replace("<existing_string>", existing_value)
                        break
    return data_dict


@when('I send a "{http_method}" request to the endpoint "{end_point_name}"')
def api_request_without_payload(context, end_point_name: str, http_method: str = 'GET') -> None:
    """ Initiates an API request with empty payload, and store the response in the Behave's context.response. """
    send_request(context=context, end_point_name=end_point_name, http_method=http_method)


@when('I send a "{http_method}" request to the endpoint "{end_point_name}" with body:')
def api_request_with_payload(context, end_point_name: str, http_method: str = 'GET') -> None:
    """
    Initiates an API request with JSON payload specified in feature file, and store the response in
    the Behave's context.response.
    """
    send_request(context=context, end_point_name=end_point_name, json_payload=json.loads(context.text),
                 http_method=http_method)


@when('I send a "{http_method}" request to the endpoint "{end_point_name}" with "{json_file}" json file in the "{test_data_dir}" directory')
def api_request_with_existing_json_file(context, end_point_name: str, json_file, test_data_dir,
                                        http_method: str = 'GET') -> None:
    """
    Initiates an API request with payload data specified in JSON file stored in test_data folder, and store
    the response in the Behave's context.response.
    """
    json_data = load_test_data(test_data_dir=test_data_dir, json_file_name=json_file)
    environment_variable_dict = {
        "<login_user>": "login_user_email",
        "<admin_user>": "email_address",
        "<admin_email>": "admin_email_address",
        "<ehr_connection_host>": "ehr_connection_host",
        "<ehr_connection_port>": "ehr_connection_port",
        "<ehr_connection_database>": "ehr_connection_database",
        "<ehr_connection_username>": "ehr_connection_username",
        "<ehr_connection_password>": "ehr_connection_password",
        "<ehr_connection_backend_password>": "ehr_connection_backend_password",
        "<smb_connection_host>": "smb_connection_host",
        "<smb_connection_port>": "smb_connection_port",
        "<smb_connection_user>": "smb_connection_user",
        "<smb_connection_share>": "smb_connection_share",
        "<smb_connection_password>": "smb_connection_password",
        "<smb_connection_backend_password>": "smb_connection_backend_password",
        "<api_connection_base_url>": "api_connection_base_url",
        "<api_connection_client_id>": "api_connection_client_id",
        "<api_connection_secret>": "api_connection_secret",
        "<api_connection_url>": "api_connection_url",
        "<api_connection_token_url>": "api_connection_token_url",
        "<domain_name>": "domain_name",
        "<execution_id>": "execution_id",
        "<organization_id>": "organization_id"
    }
    for environment_variable_name, environment_variable_value in environment_variable_dict.items():
        if environment_variable_name in str(json_data):
            if (hasattr(context, environment_variable_value) and
                    getattr(context, environment_variable_value) is not None):
                environment_variable_value = getattr(context, environment_variable_value)
            else:
                raise ValueError("The value for environment variable {} is not found in the Behave context."
                                 .format(environment_variable_name))
            json_data = set_value(json_data, environment_variable_name, environment_variable_value)
    if "<unique_string>" in str(json_data):
        json_data = set_unique_string(context, json_data)
    if "<existing_string>" in str(json_data):
        json_data = set_existing_string(json_data, context.existing_string)
    if "<unique_date>" in str(json_data):
        json_data = set_unique_date(json_data)
    if "<random_string>" in str(json_data):
        json_data = set_random_string(json_data)
    send_request(context=context, end_point_name=end_point_name, json_payload=json_data, http_method=http_method)


@then('The response status code should be "{expected_response_code}"')
def validate_response_code(context, expected_response_code: int) -> None:
    """
    Compare the response code of an API response with the expected response code.
    Raise assertion error in case of mismatched.
    :param context: The Behave context.
    :param expected_response_code: The expected HTTP status code.
    :raises AssertionError: If the response code does not match the expected code.
    :return: None
    """
    assert int(context.response.status_code) == int(expected_response_code), \
        ("Expected response status code is {0}, but got {1}."
         .format(expected_response_code, context.response.status_code))


@then('The response body of "{http_method}" "{end_point_name}" should contain a field "{field}" with value "{field_value}"')
def validate_response_body_first_level_field(context, http_method, end_point_name, field, field_value) -> None:
    """
    Compare the value of first level field of an API response body with the expected field value.
    Raise assertion error in case of mismatched.
    :param context: The Behave context.
    :param http_method: HTTP method used for the request (e.g., GET, POST, PUT, DELETE).
    :param end_point_name: Name of the API endpoint.    
    :param field: Name of the field.
    :param field_value: Expected value of the field.
    :raises AssertionError: If the value of the field does not match the expected value.
    :return: None
    """
    response_json = context.response_json
    assert field in response_json, ("{0} {1} API's response body does not contain the field {2}."
                                    .format(http_method, end_point_name, field))
    assert response_json[field] == field_value, ("{0} {1} API's {2} is not {3}"
                                                 .format(http_method, end_point_name, field, field_value))


@then('The response body of "{http_method}" "{end_point_name}" should contain data specified in "{json_file}" json file in the "{test_data_dir}" directory')
def validate_response_json(context, http_method, end_point_name, json_file, test_data_dir) -> None:
    """
    Compare the JSON of an API response body with the data supplied in the expected JSON file.
    Raise assertion error in case of mismatched.
    :param context: The Behave context.
    :param http_method: HTTP method used for the request (e.g., GET, POST, PUT, DELETE).
    :param end_point_name: Name of the API endpoint.    
    :param json_file: Name of the JSON file containing expected response body.
    :param test_data_dir: Directory name where the JSON file is stored inside the "test_data" directory.
    :raises AssertionError: If the JSON response does not match the expected JSON data.
    :return: None
    """
    json_data = load_test_data(test_data_dir=test_data_dir, json_file_name=json_file)
    response_json = context.response_json
    assert response_json == json_data, ("Response body {0} {1} API's is not matched with the json data."
                                        .format(http_method, end_point_name))


@then('The response body of "{http_method}" "{end_point_name}" should matched with the schema "{json_file}" json file in the "{schema_dir}" directory')
def validate_response_schema(context, http_method, end_point_name, json_file, schema_dir) -> None:
    """
    Validate the JSON schema of an API response body with the schema supplied in the expected JSON file.
    Raise assertion error in case of mismatched.
    :param context: The Behave context.
    :param http_method: HTTP method used for the request (e.g., GET, POST, PUT, DELETE).
    :param end_point_name: Name of the API endpoint.    
    :param json_file: Name of the JSON file containing expected schema.
    :param schema_dir: Directory name where the schema file is stored inside the "schema" directory.
    :raises AssertionError: If the JSON response does not match the expected JSON schema.
    :return: None
    """
    json_schema = load_json_schema(schema_dir=schema_dir, json_file_name=json_file)
    try:
        validate(instance=context.response_json, schema=json_schema)
    except ValidationError as validation_error:
        raise AssertionError("Response body of {0} {1} API's is not matched with the schema. Error: {2}"
                             .format(http_method, end_point_name, validation_error.message))
