"""Text transformation utilities for tenant creation workflow."""

import re

# Reserved DNS prefixes that cannot be used
RESERVED_DNS_PREFIXES = {
    "api",
    "admin",
    "www",
    "mail",
    "smtp",
    "ftp",
    "test",
    "staging",
    "prod",
    "production",
    "dev",
    "development",
    "internal",
    "localhost",
    "example",
    "demo",
    "sandbox",
}


def to_kebab_case(text: str) -> str:
    """Convert arbitrary text to kebab-case.

    Removes non-alphanumeric characters (except spaces/hyphens),
    replaces spaces and underscores with hyphens, converts to lowercase,
    and strips leading/trailing hyphens.

    Args:
        text: Input text to convert

    Returns:
        Kebab-cased string

    Examples:
        >>> to_kebab_case("Acme Corp")
        'acme-corp'
        >>> to_kebab_case("Revenue_Recovery")
        'revenue-recovery'
        >>> to_kebab_case("  Multiple   Spaces  ")
        'multiple-spaces'

    """
    # Remove non-alphanumeric characters except spaces, hyphens, underscores
    cleaned = re.sub(r"[^a-zA-Z0-9\s\-_]+", "", text)
    # Replace spaces and underscores with hyphens
    with_hyphens = re.sub(r"[\s_]+", "-", cleaned)
    # Convert to lowercase
    lowercase = with_hyphens.lower()
    # Strip leading/trailing hyphens
    return lowercase.strip("-")


def abbreviate_product(product_name: str) -> str:
    """Create product abbreviation from product name.

    Takes the first letter of each word for multi-word products.
    For single-word products, uses the first 3 letters.

    Args:
        product_name: Full product name

    Returns:
        Lowercase product abbreviation

    Examples:
        >>> abbreviate_product("Revenue Recovery")
        'rr'
        >>> abbreviate_product("Analytics")
        'ana'
        >>> abbreviate_product("Customer Success Platform")
        'csp'

    """
    words = product_name.strip().split()

    if len(words) == 1:
        # Single word: use first 3 characters
        return words[0][:3].lower()
    else:
        # Multiple words: use first letter of each word
        return "".join(word[0] for word in words if word).lower()


def is_dns_prefix_valid(dns_prefix: str) -> tuple[bool, str | None]:
    """Validate DNS prefix format and check against reserved words.

    DNS prefix must:
    - Be 3-63 characters long
    - Start with a lowercase letter
    - End with a lowercase letter or digit
    - Contain only lowercase letters, digits, and hyphens
    - Not be in the reserved words list

    Args:
        dns_prefix: DNS prefix to validate

    Returns:
        Tuple of (is_valid, error_message).
        Returns (True, None) if valid, (False, error_message) if invalid.

    Examples:
        >>> is_dns_prefix_valid("acme-corp")
        (True, None)
        >>> is_dns_prefix_valid("admin")
        (False, 'DNS prefix "admin" is reserved and cannot be used')
        >>> is_dns_prefix_valid("-invalid")
        (False, 'DNS prefix must start with a lowercase letter')
        >>> is_dns_prefix_valid("ab")
        (False, 'DNS prefix must be between 3 and 63 characters')

    """
    # Check length
    if len(dns_prefix) < 3 or len(dns_prefix) > 63:
        return False, "DNS prefix must be between 3 and 63 characters"

    # Check if in reserved list
    if dns_prefix.lower() in RESERVED_DNS_PREFIXES:
        return False, f'DNS prefix "{dns_prefix}" is reserved and cannot be used'

    # Check format: must start with lowercase letter
    if not dns_prefix[0].islower() or not dns_prefix[0].isalpha():
        return False, "DNS prefix must start with a lowercase letter"

    # Check format: must end with lowercase letter or digit
    if not (dns_prefix[-1].islower() or dns_prefix[-1].isdigit()):
        return (
            False,
            "DNS prefix must end with a lowercase letter or digit",
        )

    # Check format: only lowercase letters, digits, and hyphens allowed
    if not re.match(r"^[a-z][a-z0-9-]*[a-z0-9]$", dns_prefix):
        return (
            False,
            "DNS prefix can only contain lowercase letters, digits, and hyphens",
        )

    return True, None
