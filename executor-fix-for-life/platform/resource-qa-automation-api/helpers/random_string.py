# !/usr/bin/python3
"""
Helper methods to generate random strings.
"""
import string
from random import choice


def generate_random_string(length: int) -> str:

    """ Generate a random string of specified length. 
    :param length: Length of the random string to be generated.
    :return: Random string of specified length.
    """
    return ''.join(choice(string.ascii_letters) for _ in range(length))
