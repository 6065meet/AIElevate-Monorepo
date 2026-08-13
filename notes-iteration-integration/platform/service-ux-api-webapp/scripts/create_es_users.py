#!/usr/bin/env python3
"""
Script to create multiple users in Elasticsearch via Kibana Dev Tools.
Generates user documents with randomized data.
"""

import json
from datetime import datetime, timedelta
import random
from typing import List, Dict, Any

# Configuration
FIRST_NAMES = [
    "Emma",
    "Liam",
    "Olivia",
    "Noah",
    "Ava",
    "Ethan",
    "Sophia",
    "Mason",
    "Isabella",
    "William",
    "Mia",
    "James",
    "Charlotte",
    "Benjamin",
    "Amelia",
    "Lucas",
    "Harper",
    "Henry",
    "Evelyn",
    "Alexander",
    "Abigail",
    "Sebastian",
]

LAST_NAMES = [
    "Smith",
    "Johnson",
    "Williams",
    "Brown",
    "Jones",
    "Garcia",
    "Miller",
    "Davis",
    "Rodriguez",
    "Martinez",
    "Hernandez",
    "Lopez",
    "Gonzalez",
    "Wilson",
    "Anderson",
    "Thomas",
    "Taylor",
    "Moore",
    "Jackson",
    "Martin",
]

DOMAINS = ["ailevate.com", "example.com", "company.com"]

ROLES = ["role_viewer", "role_editor", "role_admin", "role_analyst"]

AUTH_TYPES = [
    ["MICROSOFT", "MAGICLINK"],
    ["MICROSOFT"],
    ["MAGICLINK"],
    ["GOOGLE", "MAGICLINK"],
]

GROUPS = [
    [],
    ["finance"],
    ["engineering"],
    ["marketing"],
    ["finance", "operations"],
]


def generate_user_data(
    email: str = None,
    name: str = None,
    active: bool = True,
    roles: List[str] = None,
    auth_types: List[str] = None,
    groups: List[str] = None,
) -> Dict[str, Any]:
    """Generate a user document with random or specified data."""

    # Generate random name if not provided
    if not name:
        first_name = random.choice(FIRST_NAMES)
        last_name = random.choice(LAST_NAMES)
        name = f"{first_name} {last_name}"
    else:
        first_name = name.split()[0] if name else "User"
        last_name = name.split()[-1] if len(name.split()) > 1 else "Name"

    # Generate email if not provided
    if not email:
        domain = random.choice(DOMAINS)
        email = f"{first_name.lower()}.{last_name.lower()}@{domain}"

    # Random created date (between 90 and 365 days ago)
    days_ago = random.randint(90, 365)
    created_at = datetime.utcnow() - timedelta(days=days_ago)

    # Random last sign in (between 0 and 30 days ago, or None)
    last_sign_in = None
    if active and random.random() > 0.2:  # 80% chance of having signed in
        sign_in_days_ago = random.randint(0, 30)
        last_sign_in = datetime.utcnow() - timedelta(days=sign_in_days_ago)

    # Random roles, auth types, groups if not provided
    if roles is None:
        num_roles = random.choices([1, 2, 3], weights=[70, 25, 5])[0]
        roles = random.sample(ROLES, k=min(num_roles, len(ROLES)))

    if auth_types is None:
        auth_types = random.choice(AUTH_TYPES)

    if groups is None:
        groups = random.choice(GROUPS)

    user_doc = {
        "user": {
            "email": email,
            "name": name,
            "active": active,
            "createdAt": created_at.isoformat() + "Z",
            "authTypes": auth_types,
            "roles": roles,
            "groups": groups,
        }
    }

    if last_sign_in:
        user_doc["user"]["lastSignIn"] = last_sign_in.isoformat() + "Z"

    return user_doc


def generate_kibana_commands(num_users: int = 10, index_name: str = "users") -> str:
    """Generate Kibana Dev Tools commands to create multiple users."""

    commands = []
    commands.append(f"# Generated {num_users} users for Elasticsearch")
    commands.append("# Copy and paste into Kibana Dev Tools\n")

    for i in range(num_users):
        user_data = generate_user_data()
        email = user_data["user"]["email"]

        # POST command
        commands.append(f"POST /{index_name}/_doc/{email}")

        # JSON body
        commands.append(json.dumps(user_data, indent=2))

        # Separator
        commands.append("")

    return "\n".join(commands)


def generate_specific_users() -> str:
    """Generate specific test users with predefined data."""

    commands = []
    commands.append("# Specific test users for Elasticsearch")
    commands.append("# Copy and paste into Kibana Dev Tools\n")

    # Define specific users
    specific_users = [
        {
            "email": "admin@ailevate.com",
            "name": "Admin User",
            "active": True,
            "roles": ["role_admin", "role_viewer"],
            "auth_types": ["MICROSOFT", "MAGICLINK"],
            "groups": [],
        },
        {
            "email": "john.doe@ailevate.com",
            "name": "John Doe",
            "active": True,
            "roles": ["role_viewer"],
            "auth_types": ["MICROSOFT"],
            "groups": ["engineering"],
        },
        {
            "email": "jane.smith@ailevate.com",
            "name": "Jane Smith",
            "active": True,
            "roles": ["role_editor", "role_viewer"],
            "auth_types": ["MAGICLINK"],
            "groups": ["finance"],
        },
        {
            "email": "inactive.user@ailevate.com",
            "name": "Inactive User",
            "active": False,
            "roles": ["role_viewer"],
            "auth_types": ["MICROSOFT"],
            "groups": [],
        },
    ]

    for user_spec in specific_users:
        user_data = generate_user_data(**user_spec)
        email = user_data["user"]["email"]

        commands.append(f"POST /users/_doc/{email}")
        commands.append(json.dumps(user_data, indent=2))
        commands.append("")

    return "\n".join(commands)


def main():
    """Main function to generate user creation commands."""

    print("=" * 80)
    print("Elasticsearch User Generator for Kibana Dev Tools")
    print("=" * 80)
    print()

    # Menu
    print("Choose an option:")
    print("1. Generate random users")
    print("2. Generate specific test users")
    print("3. Generate both")
    print()

    choice = input("Enter choice (1-3): ").strip()

    output = []

    if choice in ["1", "3"]:
        try:
            num_users = int(
                input("How many random users to generate? (default 10): ") or "10"
            )
        except ValueError:
            num_users = 10

        print(f"\nGenerating {num_users} random users...")
        output.append(generate_kibana_commands(num_users))

    if choice in ["2", "3"]:
        print("\nGenerating specific test users...")
        output.append(generate_specific_users())

    # Combine output
    full_output = "\n\n".join(output)

    # Save to file
    output_file = "kibana_create_users.txt"
    with open(output_file, "w") as f:
        f.write(full_output)

    print(f"\n✓ Commands saved to: {output_file}")
    print("\nNext steps:")
    print(
        "1. Open Kibana Dev Tools (http://your-kibana-instance/app/dev_tools#/console)"
    )
    print(f"2. Copy the contents of {output_file}")
    print("3. Paste into the Dev Tools console")
    print("4. Run the commands")
    print()

    # Also print to console for quick copy
    print("=" * 80)
    print("KIBANA COMMANDS (also saved to file)")
    print("=" * 80)
    print(full_output)


if __name__ == "__main__":
    main()
