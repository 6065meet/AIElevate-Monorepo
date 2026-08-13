def get_users_from_list_response(response_json):
    """Return user objects from a /users/list ListParams response."""
    return [item.get("user", item) for item in response_json.get("data", [])]
