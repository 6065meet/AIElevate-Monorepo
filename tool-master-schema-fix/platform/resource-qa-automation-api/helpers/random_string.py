"""
Helper methods to generate random strings.
"""
import string
from random import choice


def generate_random_string(length: int, is_build_prefix=False, behave_context=None) -> str:
    """ Generate a random string of specified length.
    :param length: Length of the random string to be generated.
    :param is_build_prefix: Optional build id prefix. If not provided, build prefix will not be included.
    :param behave_context: Context object containing the build_id.
    :return: Random string of specified length.
    """
    if (is_build_prefix and behave_context and hasattr(behave_context, "build_id")
            and behave_context.build_id is not None and behave_context.build_id != "build0"):
        return "{}_{}".format(behave_context.build_id, ''.join(choice(string.ascii_letters)
                                                               for _ in range(length)))
    return ''.join(choice(string.ascii_letters) for _ in range(length))
