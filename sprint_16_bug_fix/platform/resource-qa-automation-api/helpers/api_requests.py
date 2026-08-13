"""
Helper methods for API requests
"""
import requests


def send_request(context, end_point_name: str, json_payload=None, http_method: str = "GET") -> None:
    """
    Initiates an API request based on the provided parameters, and store the response in the Behave's context.response.
    :param context: The Behave context.
    :param end_point_name: Name of the API endpoint.   
    :param json_payload: JSON data to send with the request (optional).
    :param http_method: HTTP method to use for request. Default: "GET".
    :return: None
    """
    auth_cookie = None if "service-ai" in context.base_url or "localhost" in context.base_url else context.auth_cookie
    context.payload = json_payload
    if http_method.upper() == "GET":
        context.response = requests.get(context.base_url + end_point_name, cookies=auth_cookie, verify=False,
                                        json=json_payload)
    elif http_method.upper() == "POST":
        context.response = requests.post(context.base_url + end_point_name, cookies=auth_cookie, verify=False,
                                         json=json_payload)
    elif http_method.upper() == "PUT":
        context.response = requests.put(context.base_url + end_point_name, cookies=auth_cookie, verify=False,
                                        json=json_payload)
    elif http_method.upper() == "DELETE":
        context.response = requests.delete(context.base_url + end_point_name, cookies=auth_cookie, verify=False,
                                           json=json_payload)
    else:
        raise ValueError("Unsupported HTTP method: {}. Only GET/POST/PUT/Delete are supported.".format(http_method))
