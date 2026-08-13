"""
Helper methods to validate if claims exist in the application.
"""


def claim_exists(context):
    """ Method to check if claims exist in the environment. """
    context.claims_exist = False
    context.claim_id_list = []
    context.claim_details_list = []
    context.execute_steps('when I send a "POST" request to the endpoint '
                          '"/claims" with "{}" json file in the "claims" directory'
                          .format("post_claims_request_basic_success.json"))
    response_json = context.response.json()
    if "totals" in response_json and "count" in response_json["totals"] and int(response_json["totals"]["count"]) > 1:
        context.claims_exist = True
        assert "docs" in response_json, "No claim documents found in the response."
        for claim in response_json["docs"]:
            context.claim_id_list.append(claim["id"])
            claim_backend_id = claim.get("uniqueId")
            claim["backend_id"] = claim_backend_id
            organization_id = claim.get("organization_id")
            context.execute_steps('when I send a "GET" request to the endpoint "/organizations/{}"'
                                  .format(organization_id))
            connection_id = context.response.json().get("connection_id")
            claim["connection_id"] = connection_id
            context.execute_steps('when I send a "GET" request to the endpoint "/claims/{}"'.format(claim_backend_id))
            claim["claim_guid"] = context.response.json().get("source_claim_guid")
            context.claim_details_list.append(claim)
