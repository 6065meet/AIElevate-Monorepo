#!/usr/bin/env python3
"""
Helper methods to validate zodErrors object of API response.
"""
import json


def validate_zod_errors_request_body_validations(endpoint: str, response_json: dict, expected_errors=None,
                                                 expected_items_errors=None) -> None:
    """ Validate that the response JSON contains the expected zodErrors for the request body validations.
    :param endpoint: The API endpoint name with HTTP method. e.g. "POST /user_management/roles/users"
    :param response_json: The JSON response from the API.
    :param expected_errors: A dictionary where keys are field names and values are expected error messages.
    :param expected_items_errors: A dictionary where keys are field names and values are expected error 
                                    messages under items object.
    :return: None
    """
    if expected_errors is None:
        expected_errors = {}
    if expected_items_errors is None:
        expected_items_errors = {}
    assert "type" in response_json and response_json["type"] == "ValidationError", \
        ('Response of {} does not contain "type" field or it is not "ValidationError".'.format(endpoint))
    assert "error" in response_json and (response_json["error"] == "Request body validation failed" or
                                         response_json["error"] == "Request params validation failed"), \
        ('Response of {} does not contain "error" field or it does not have proper value.'.format(endpoint))
    assert ("meta" in response_json and isinstance(response_json["meta"], dict) and
            "zodErrors" in response_json["meta"]), \
        ('Response of {} does not contain "meta" field or it does not have valid value.'.format(endpoint))

    zod_errors = response_json["meta"]["zodErrors"]
    zod_error_dict = json.loads(zod_errors) if isinstance(zod_errors, str) else zod_errors
    zod_error_properties = zod_error_dict.get("properties", {})
    for field, expected_message in expected_errors.items():
        assert field in zod_error_properties, \
            ('Response of {} does not contain validation for "{}" field.'.format(endpoint, field))
        assert "errors" in zod_error_properties[field] and isinstance(zod_error_properties[field]["errors"], list), \
            ('Response of {} does not contain "errors" field or it is not a list for "{}" field.'
             .format(endpoint, field))
        assert any(expected_message in field_error for field_error in zod_error_properties[field]["errors"]), \
            ('Response of {} does not contain expected error message "{}" for "{}" field.'
             .format(endpoint, expected_message, field))
    for field, expected_message in expected_items_errors.items():
        assert field in zod_error_properties, \
            ('Response of {} does not contain validation for "{}" field.'.format(endpoint, field))
        assert "items" in zod_error_properties[field] and isinstance(zod_error_properties[field]["items"], list), \
            ('Response of {} does not contain "items" field or it is not a list for "{}" field.'
             .format(endpoint, field))
        assert any(expected_message in field_item_error["errors"] for field_item_error in
                   zod_error_properties[field]["items"]), \
            ('Response of {} does not contain expected error message "{}" for "{}" field.'
             .format(endpoint, expected_message, field))
