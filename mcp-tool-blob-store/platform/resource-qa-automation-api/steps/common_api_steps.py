# !/usr/bin/python3
"""
Common steps for API test-cases.
"""
import json

from behave import then, when
from jsonschema import validate
from jsonschema.exceptions import ValidationError

from helpers.api_requests import send_request
from helpers.date_string import generate_date_string
from helpers.json_utility import load_test_data, load_json_schema
from helpers.random_string import generate_random_string


def set_ehr_password(data_dict, ehr_password) -> dict:
    for dict_key, dict_value in data_dict.items():
        if isinstance(dict_value, dict):
            data_dict[dict_key] = set_ehr_password(dict_value, ehr_password)
    for key_name, old_value in data_dict.items():
        if old_value == "<ehr_connection_password>":
            data_dict[key_name] = ehr_password
            break
        if old_value == "<ehr_connection_backend_password>":
            data_dict[key_name] = ehr_password
            break
    return data_dict


def set_unique_string(data_dict) -> dict:
    for dict_key, dict_value in data_dict.items():
        if isinstance(dict_value, dict):
            data_dict[dict_key] = set_unique_string(dict_value)
    for key_name, old_value in data_dict.items():
        if "<unique_string>" in str(old_value):
            if isinstance(old_value, str):
                data_dict[key_name] = old_value.replace("<unique_string>", generate_random_string(6))
            if isinstance(old_value, list):
                for old_value_itr, old_value_v in enumerate(old_value):
                    if "<unique_string>" in str(old_value_v):
                        data_dict[key_name][old_value_itr] = old_value_v.replace("<unique_string>",
                                                                                 generate_random_string(6))
    return data_dict


def set_unique_date(data_dict) -> dict:
    for dict_key, dict_value in data_dict.items():
        if isinstance(dict_value, dict):
            data_dict[dict_key] = set_unique_date(dict_value)
    for key_name, old_value in data_dict.items():
        if "<unique_date>" in str(old_value):
            if isinstance(old_value, str):
                data_dict[key_name] = old_value.replace("<unique_date>", generate_date_string())
            if isinstance(old_value, list):
                for old_value_itr, old_value_v in enumerate(old_value):
                    if "<unique_date>" in str(old_value_v):
                        data_dict[key_name][old_value_itr] = old_value_v.replace("<unique_date>",
                                                                                 generate_date_string())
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
    Initiates an API request with json payload specified in feature file, and store the response in 
    the Behave's context.response.
    """
    send_request(context=context, end_point_name=end_point_name, json_payload=json.loads(context.text),
                 http_method=http_method)


@when('I send a "{http_method}" request to the endpoint "{end_point_name}" with "{json_file}" json file in the "{test_data_dir}" directory')
def api_request_with_existing_json_file(context, end_point_name: str, json_file, test_data_dir,
                                        http_method: str = 'GET') -> None:
    """
    Initiates an API request with payload data specified in json file stored in test_data folder, and store 
    the response in the Behave's context.response.
    """
    json_data = load_test_data(test_data_dir=test_data_dir, json_file_name=json_file)
    if "<ehr_connection_password>" in str(json_data):
        json_data = set_ehr_password(json_data, context.ehr_connection_password)
    if "<ehr_connection_backend_password>" in str(json_data):
        json_data = set_ehr_password(json_data, context.ehr_connection_backend_password)
    if "<unique_string>" in str(json_data):
        json_data = set_unique_string(json_data)
    if "<existing_string>" in str(json_data):
        json_data = set_existing_string(json_data, context.existing_string)
    if "<unique_date>" in str(json_data):
        json_data = set_unique_date(json_data)
    send_request(context=context, end_point_name=end_point_name, json_payload=json_data, http_method=http_method)


@then('The "{http_method}" "{end_point_name}" endpoint should return code "{expected_response_code}"')
def validate_response_code(context, http_method: str, end_point_name: str, expected_response_code: int) -> None:
    """
    Compare the response code of an API response with the expected response code.
    Raise assertion error in case of mismatched.
    :param context: The Behave context.
    :param http_method: HTTP method used for the request (e.g., GET, POST).
    :param end_point_name: Name of the API endpoint.    
    :param expected_response_code: The expected HTTP status code.
    :raises AssertionError: If the response code does not match the expected code.
    :return: None
    """
    # print(context.response.text)  # Un-comment this line to debug the test case locally in case of failure.
    assert int(context.response.status_code) == int(expected_response_code), \
        "For API {0} {1}, expected response code is {2}, but got {3}.".format(http_method, end_point_name,
                                                                              expected_response_code,
                                                                              context.response.status_code)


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
    assert context.response.json()[field] == field_value, ("{0} {1} API's {2} is not {3}"
                                                           .format(http_method, end_point_name, field, field_value))


@then('The response body of "{http_method}" "{end_point_name}" should contain data specified in "{json_file}" json file in the "{test_data_dir}" directory')
def validate_response_json(context, http_method, end_point_name, json_file, test_data_dir) -> None:
    """
    Compare the json of an API response body with the data supplied in the expected json file.
    Raise assertion error in case of mismatched.
    :param context: The Behave context.
    :param http_method: HTTP method used for the request (e.g., GET, POST, PUT, DELETE).
    :param end_point_name: Name of the API endpoint.    
    :param json_file: Name of the json file containing expected response body.
    :param test_data_dir: Directory name where the json file is stored inside the "test_data" directory.
    :raises AssertionError: If the json response does not match the expected json data.
    :return: None
    """
    json_data = load_test_data(test_data_dir=test_data_dir, json_file_name=json_file)
    assert context.response.json() == json_data, ("Response body {0} {1} API's is not matched with the json data."
                                                  .format(http_method, end_point_name))


@then('The response body of "{http_method}" "{end_point_name}" should matched with the schema "{json_file}" json file in the "{schema_dir}" directory')
def validate_response_schema(context, http_method, end_point_name, json_file, schema_dir) -> None:
    """
    Validate the json schema of an API response body with the schema supplied in the expected json file.
    Raise assertion error in case of mismatched.
    :param context: The Behave context.
    :param http_method: HTTP method used for the request (e.g., GET, POST, PUT, DELETE).
    :param end_point_name: Name of the API endpoint.    
    :param json_file: Name of the json file containing expected schema.
    :param schema_dir: Directory name where the schema file is stored inside the "schema" directory.
    :raises AssertionError: If the json response does not match the expected json schema.
    :return: None
    """
    json_schema = load_json_schema(schema_dir=schema_dir, json_file_name=json_file)
    try:
        validate(instance=context.response.json(), schema=json_schema)
    except ValidationError as validation_error:
        raise AssertionError("Response body of {0} {1} API's is not matched with the schema. Error: {2}"
                             .format(http_method, end_point_name, validation_error.message))
