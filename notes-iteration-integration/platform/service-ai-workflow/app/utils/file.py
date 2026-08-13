"""File utility functions."""

import os
import re
from typing import NewType

from app.core.config import settings

SanitizedFilePath = NewType("SanitizedFilePath", str)
SanitizedFileName = NewType("SanitizedFileName", str)

base_dir = os.path.realpath(os.path.abspath(settings.CSV_FILES_VOLUME_PATH))


def sanitize_file_path(filename: str) -> SanitizedFilePath:
    """Safely join the user-provided filename to the allowed CSV files directory."""
    # Reject empty or obviously unsafe filenames
    sanitized_filename = verify_filename(filename)

    # Join and normalize the file path
    abs_path = os.path.realpath(
        os.path.normpath(os.path.join(base_dir, sanitized_filename))
    )

    return verify_file_path(abs_path)


def verify_filename(filename) -> SanitizedFileName:
    """Verify that the given filename is valid."""
    if not isinstance(filename, str):
        raise ValueError("Filename must be a string.")

    if not filename or not re.match(r"^[a-zA-Z0-9_\-\.]+\.csv$", filename):
        raise ValueError("Invalid filename provided.")

    return SanitizedFileName(os.path.normpath(filename))


def verify_file_path(file_path: str) -> SanitizedFilePath:
    """Verify that the given file path exists within the allowed CSV files directory."""
    verify_filename(os.path.basename(file_path))

    canonical_path = os.path.realpath(file_path)

    base_dir_case = os.path.normcase(base_dir)
    canonical_case = os.path.normcase(canonical_path)

    if (
        os.path.commonpath([base_dir_case, canonical_case]) != base_dir_case
        or canonical_case == base_dir_case
    ):
        raise ValueError("Invalid or unsafe CSV filename.")

    if not os.path.exists(canonical_path):
        raise FileNotFoundError("CSV file does not exist.")

    if os.path.islink(file_path):
        raise ValueError("Path cannot be a symlink.")

    return SanitizedFilePath(canonical_path)


def verify_and_delete_file(file_path: SanitizedFilePath) -> None:
    """Securely delete file at the given path after verifying."""
    os.remove(verify_file_path(file_path))
