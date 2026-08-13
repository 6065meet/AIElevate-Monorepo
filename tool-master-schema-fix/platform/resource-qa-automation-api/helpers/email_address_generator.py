"""
Helper methods to generate valid email addresses
"""
from helpers.random_string import generate_random_string


def generate_unique_random_email_address(context, existing_emails, internal=False, new_domain_name=None):
    new_email_address = generate_random_email_address(context, internal=internal, new_domain_name=new_domain_name)
    return new_email_address if new_email_address not in existing_emails \
        else generate_unique_random_email_address(context, existing_emails)


def generate_random_email_address(context, internal=False, new_domain_name=None):
    random_string = generate_random_string(length=10, is_build_prefix=True, behave_context=context).lower()
    environment_domain = new_domain_name if new_domain_name else context.domain_name
    if internal:
        return "api_automation_internal_{}@{}".format(random_string, environment_domain)
    else:
        return "api_automation_{}@{}".format(random_string, environment_domain)
