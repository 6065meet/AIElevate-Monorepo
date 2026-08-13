"""
Helper methods to validate if claims exist in the application.
"""


def claim_exist(context):
    """ Method to check if claims exist in the environment. """
    context.claim_exist = False
    context.claim_id_list = []
    context.claim_details_list = []
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/claims" with "{}" json file in the "claims" directory'
                          .format("post_claims_request_basic_success.json"))
    response_json = context.response.json()
    if "totals" in response_json and "count" in response_json["totals"] and int(response_json["totals"]["count"]) > 1:
        context.claim_exist = True
        assert "docs" in response_json, "No claim documents found in the response."
        context.claim_id_list = [claim["id"] for claim in response_json["docs"]]
        context.claim_details_list.extend(response_json["docs"])
