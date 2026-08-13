# !/usr/bin/python3
"""
Helper methods to generate valid email addresses
"""
from helpers.random_string import generate_random_string


def generate_unique_random_email_address(context, existing_emails):
    new_email_address = generate_random_email_address(context)
    return new_email_address if new_email_address not in existing_emails \
        else generate_unique_random_email_address(context, existing_emails)


def generate_random_email_address(context):
    random_string = generate_random_string(length=10).lower()
    if context.environment == "test":
        return "api_automation_{}@ailevatetest.onmicrosoft.com".format(random_string)
    elif context.environment == "dev":
        return "api_automation_{}@ailevate0dev.onmicrosoft.com".format(random_string)
    else:
        raise RuntimeError("The Environment is not supported by the automation framework.")
