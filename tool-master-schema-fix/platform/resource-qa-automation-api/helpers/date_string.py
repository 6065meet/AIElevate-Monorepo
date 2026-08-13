"""
Helper methods to generate a date string.
"""
import datetime
from datetime import timezone


def generate_date_time_string() -> str:
    """ Generate date-time string.
    :return: Date-time string.
    """
    unique_datetime = datetime.datetime.now(timezone.utc)
    return unique_datetime.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3]
