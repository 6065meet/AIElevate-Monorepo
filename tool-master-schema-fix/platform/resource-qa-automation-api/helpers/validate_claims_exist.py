"""
Helper methods to validate if claims exist in the application.
"""


def claim_exists(context):
    """ Method to check if claims exist in the environment. """
    service_base_url = context.base_url
    context.base_url = context.env_base_url  # Ensure we are using the main base URL
    context.claims_exist = False
    context.claim_id_list = []
    context.claim_details_list = []
    try:
        context.execute_steps('when I send a "POST" request to the endpoint '
                              '"/claims" with "{}" json file in the "claims" directory'
                              .format("post_claims_request_basic_success.json"))
        response_json = context.response_json
        assert int(context.response.status_code) == 200, ("Failed to fetch claims using the POST /claims API. "
                                                          "Status Code: {}, Response: {}"
                                                          .format(context.response.status_code, context.response.text))
        assert ("totals" in response_json and "count" in response_json["totals"] and
                int(response_json["totals"]["count"]) > 1), "Sufficient claims are not fetched by the POST /claims API."
        assert "docs" in response_json, "No claim documents found in the response."
        context.claims_exist = True
        for claim in response_json["docs"]:
            context.claim_id_list.append(claim["id"])
            claim_backend_id = claim.get("uniqueId")
            claim["backend_id"] = claim_backend_id
            organization_id = claim.get("organization_id")
            context.execute_steps('when I send a "GET" request to the endpoint "/organizations/{}"'
                                  .format(organization_id))
            response_json = context.response_json
            assert "ehr_vendor_id" in response_json, \
                ('EHR Vendor ID not found in the response of GET "/organizations/{}" endpoint'.format(organization_id))
            if response_json.get("ehr_vendor_id") and response_json.get("ehr_vendor_id").lower() != "nextgen":
                continue  # Skip if the EHR vendor is not NextGen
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
            assert "source_claim_guid" in response_json, \
                ('Source Claim GUID not found in the response of GET "/claims/{}" endpoint'.format(claim_backend_id))
            claim["claim_guid"] = response_json.get("source_claim_guid")
            context.claim_details_list.append(claim)
        assert len(context.claim_id_list) > 0, "No claims are fetched using the POST /claims API."
        assert len(context.claim_details_list) > 0, "No claim details are fetched using the POST /claims API."
        for claim in context.claim_details_list:
            assert "claim_guid" in claim and claim["claim_guid"] is not None, \
                ("Claim guid is not found for claim id: {}".format(claim["id"]))
            assert "connection_id" in claim and claim["connection_id"] is not None, \
                ("Connection id is not found for claim id: {}".format(claim["id"]))
            assert "backend_id" in claim and claim["backend_id"] is not None, \
                ("Backend id is not found for claim id: {}".format(claim["id"]))
    finally:
        context.base_url = service_base_url  # Restore the original base URL
