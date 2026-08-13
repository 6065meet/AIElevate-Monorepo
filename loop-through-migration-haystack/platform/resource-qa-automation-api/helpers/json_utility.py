# !/usr/bin/python3
"""
Helper methods for json data
"""
import json
import os


def _load_json_data(json_file_path) -> dict:
    with open(json_file_path, "r") as file:
        json_data = json.load(file)
    return json_data


def load_test_data(json_file_name, test_data_dir) -> dict:
    """ Helper method to return json data from the provided json file stored in test_data_dir directory of
        "test_data" directory.
    :param json_file_name: Name of the json file.
    :param test_data_dir: Directory name where the json file is stored inside the "test_data" directory.
    :return: Json data in dict format.
    """
    return _load_json_data(os.path.join("test_data", test_data_dir, json_file_name))


def load_json_schema(json_file_name, schema_dir) -> dict:
    """ Helper method to return json data from the provided json file stored in schema_dir directory of "schema"
        directory.
    :param json_file_name: Name of the json file.
    :param schema_dir: Directory name where the schema file is stored inside the "schema" directory.
    :return: Json schema in dict format.
    """
    return _load_json_data(os.path.join("schema", schema_dir, json_file_name))
