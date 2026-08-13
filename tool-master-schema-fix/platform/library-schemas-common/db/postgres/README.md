# PostgreSQL Schema Resources

This directory acts as the central platform repository for all PostgreSQL schema definitions and Alembic migration scripts. The relational database is physically owned by the `service-ai-relational-data` service, but the schemas are centralized here to allow platform-wide visibility and to serve as the single source of truth for the data model.

## Directory Layout

```text
migrations/
  versions/     ← Alembic auto-generated Python migration scripts
views/          ← (Optional) Readable view and materialized-view definitions
seed/           ← (Optional) Reference-data seed scripts such as CARC and RARC codes
```

## Alembic Architecture

We have completely transitioned away from raw, manually ordered SQL scripts (e.g. `V001__...sql`) and custom checksum verification loaders. 

The schema is now fully managed by **Alembic**, standardizing how we execute, track, and autogenerate database migrations.

- **The Service (`service-ai-relational-data`)**: Owns the execution configuration (`alembic.ini`), the connection logic (`migrations/env.py`), and triggers the migrations.
- **The Library (`library-schemas-common`)**: Owns the actual `versions/` folder containing the historical Python migration scripts.

## Adding a Migration (Autogeneration)

Because the `service-ai-relational-data` application owns the connection context, you must generate new migrations from within that service, but Alembic will automatically save the new files into this library!

1. Make your changes to the SQLAlchemy models in `service-ai-relational-data/app/models/domain/`.
2. Ensure `AKV_VAULT_NAME` is set or you are running in `stub` mode (configured in `config.py`).
3. From the `service-ai-relational-data` directory, run:
   ```bash
   poetry run alembic revision --autogenerate -m "added priority column to claims"
   ```
4. Alembic will automatically compare your SQLAlchemy models against the current database, generate the delta, and create a new file like `dac17ff6af9e_added_priority_column_to_claims.py` inside `library-schemas-common/db/postgres/migrations/versions`.
5. Review the generated Python file carefully to ensure the `upgrade()` and `downgrade()` functions correctly reflect your intentions.

## Service Deployment & Bootstrapping

You do **not** need to manually execute SQL scripts against the database during deployments. 

When `service-ai-relational-data` boots up (if the `release-ai-9530-relational-db` feature flag is enabled), it automatically executes `alembic upgrade head` in an isolated subprocess. This guarantees the database schema is perfectly synchronized with the codebase before the API begins accepting traffic.

## Rollback / Downgrade Strategy

Automated downgrades during application startup are strictly prohibited to prevent catastrophic data loss during blue/green deployments. 

If you need to rollback a migration, you must run the Alembic downgrade command manually from your terminal (or via a deliberate CI/CD rollback job):

```bash
# From service-ai-relational-data directory:

# Undo the very last migration
poetry run alembic downgrade -1

# Rollback to a specific revision hash
poetry run alembic downgrade <revision_hash>

# Wipe the schema entirely (drops all tables)
poetry run alembic downgrade base
```

Alembic will read the `downgrade()` function from the corresponding Python script in the `versions/` folder and apply the inverse operations (e.g., `DROP COLUMN`).
