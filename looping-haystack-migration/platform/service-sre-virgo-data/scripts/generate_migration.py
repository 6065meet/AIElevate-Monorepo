"""Generate Alembic migration file from current SQLAlchemy models.

This script uses Alembic's autogenerate feature to compare the current state
of SQLAlchemy models with the database schema and generate a migration file
with the necessary changes.
"""

import sys
from pathlib import Path


def generate_migration(message: str) -> int:
    """Generate a new Alembic migration file.

    Args:
        message: Description of the migration changes.

    Returns:
        0 on success, 1 on failure.

    """
    try:
        from alembic import command
        from alembic.config import Config

        # Determine paths
        service_root = Path.cwd()
        alembic_ini = service_root / "migrations" / "alembic.ini"

        if not alembic_ini.exists():
            print("Error: alembic.ini not found at migrations/alembic.ini")
            print("Please ensure you're running this from the service root directory.")
            return 1

        # Create Alembic config
        alembic_cfg = Config(str(alembic_ini))

        # Generate migration
        print(f"Generating migration: {message}")
        print("Comparing models with current database state...")
        
        command.revision(
            alembic_cfg,
            message=message,
            autogenerate=True,
        )

        print("\nSuccess! Migration file generated.")
        print("\nNext steps:")
        print("1. Review the generated migration file in migrations/versions/")
        print("2. Test the migration: poetry run alembic upgrade head")
        print("3. If needed, manually adjust the migration file")
        
        return 0

    except ImportError as e:
        print(f"Error: Required package not found: {e}")
        print("Please ensure alembic is installed: poetry add alembic")
        return 1
    except Exception as e:
        print(f"Error generating migration: {e}")
        import traceback
        traceback.print_exc()
        return 1


def main() -> int:
    """Execute the migration generation script.

    Returns:
        0 on success, 1 on failure.

    """
    if len(sys.argv) < 2:
        print("Usage: poetry run generate-migration <message>")
        print("\nExample:")
        print('  poetry run generate-migration "add user table"')
        print('  poetry run generate-migration "update tenant schema"')
        return 1

    # Join all arguments as the message
    message = " ".join(sys.argv[1:])
    
    return generate_migration(message)


if __name__ == "__main__":
    sys.exit(main())
