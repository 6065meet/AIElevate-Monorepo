"""
Helper methods for API requests
"""

import json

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
    context.payload = json_payload
    if http_method.upper() == "GET":
        context.response = requests.get(context.base_url + end_point_name, cookies=context.auth_cookie, verify=False,
                                        json=json_payload)
    elif http_method.upper() == "POST":
        context.response = requests.post(context.base_url + end_point_name, cookies=context.auth_cookie, verify=False,
                                         json=json_payload)
    elif http_method.upper() == "PUT":
        context.response = requests.put(context.base_url + end_point_name, cookies=context.auth_cookie, verify=False,
                                        json=json_payload)
    elif http_method.upper() == "PATCH":
        context.response = requests.patch(context.base_url + end_point_name, cookies=context.auth_cookie, verify=False,
                                          json=json_payload)
    elif http_method.upper() == "DELETE":
        context.response = requests.delete(context.base_url + end_point_name, cookies=context.auth_cookie,
                                           verify=False, json=json_payload)
    else:
        raise ValueError("Unsupported HTTP method: {}. Only GET/POST/PUT/PATCH/Delete are supported.".format(http_method))
    try:
        context.response_json = context.response.json() if context.response.text else {}
    except json.decoder.JSONDecodeError:
        context.response_json = {}
        if "502 Bad Gateway" in context.response.text:
            raise Exception("Received 502 Bad Gateway error. This may be due to the service being unavailable or "
                            "taking too long to respond. Please check the service status and try again. "
                            "Response Text: {}".format(context.response.text))
        else:
            context.response_text = context.response.text
    # Below line is commented to avoid logging sensitive information in the console. 
    # You can uncomment it for the local run for the debugging purposes.
    # if json_payload:
    #     payload_text = (str(json_payload).replace(context.ehr_connection_password, "*****")
    #                     .replace(context.ehr_connection_backend_password, "**********")
    #                     .replace(context.smb_connection_password, "******")
    #                     .replace(context.smb_connection_backend_password, "************")
    #                     .replace(context.api_connection_secret, "**************"))
    #     print("Request URL: {}, HTTP Method: {}, Payload: {}, Response Status Code: {}"
    #           .format(context.base_url + end_point_name, http_method, payload_text, context.response.status_code))
    # if context.response.text:
    #     response_text = (str(context.response.text).replace(context.ehr_connection_password, "*****")
    #                      .replace(context.ehr_connection_backend_password, "**********")
    #                      .replace(context.smb_connection_password, "******")
    #                      .replace(context.smb_connection_backend_password, "************")
    #                      .replace(context.api_connection_secret, "**************"))
    #     print("Response Body: {}".format(response_text))
