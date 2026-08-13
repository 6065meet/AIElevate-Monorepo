"""Seed elastic data

Revision ID: 5ae96a1be93c
Revises: 5d1d78d70a72
Create Date: 2026-06-15 12:04:04.716784

"""
from typing import Sequence, Union
import json
from pathlib import Path

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import insert


# revision identifiers, used by Alembic.
revision: str = '5ae96a1be93c'
down_revision: Union[str, None] = '5d1d78d70a72'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def get_seed_dir() -> Path:
    # __file__ is in platform/library-schemas-common/db/postgres/migrations/versions
    return Path(__file__).resolve().parents[2] / "seed_data"


def upgrade() -> None:
    seed_dir = get_seed_dir()
    if not seed_dir.exists():
        print(f"Seed dir {seed_dir} not found. Skipping data seed.")
        return

    bind = op.get_bind()
    meta = sa.MetaData()
    meta.reflect(bind=bind)

    table_mappings = {
        "authentication_configurations": {"table": "authentication_configuration", "pk": "id"},
        "connection_configurations": {"table": "connection_configuration", "pk": "id"},
        "ehr_vendors": {"table": "ehr_vendor", "pk": "id"},
        "medical_codes": {"table": "medical_code", "pk": "id"},
        "onboarding_steps": {"table": "onboarding_step", "pk": "id"},
        "roles": {"table": "role", "pk": "id"},
        "security_settings": {"table": "security_setting", "pk": "id"},
        "tools": {"table": "tool", "pk": "id"},
        "truepay_payers": {"table": "truepay_payer", "pk": "id"},
    }

    def upsert_docs(file_path: Path, table_name: str, pk_name: str):
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        
        docs_raw = data.get("docs", data) if isinstance(data, dict) else data
        if not isinstance(docs_raw, list):
            return
            
        table = meta.tables.get(table_name)
        if table is None:
            print(f"Table {table_name} not found. Skipping.")
            return

        valid_columns = set(table.columns.keys())
        
        records = []
        for doc in docs_raw:
            if not isinstance(doc, dict) or pk_name not in doc:
                continue
            
            record = {}
            for col in valid_columns:
                record[col] = doc.get(col)
            # If inserting into truepay_payer, UUID conversion might be required if string is invalid, but PostgreSQL handles valid UUID strings.
            records.append(record)
            
        if not records:
            return
            
        chunk_size = 500
        for i in range(0, len(records), chunk_size):
            chunk = records[i:i+chunk_size]
            stmt = insert(table).values(chunk)
            
            update_dict = {c.name: c for c in stmt.excluded if c.name != pk_name}
            if update_dict:
                stmt = stmt.on_conflict_do_update(
                    index_elements=[pk_name],
                    set_=update_dict
                )
            else:
                stmt = stmt.on_conflict_do_nothing(index_elements=[pk_name])
                
            bind.execute(stmt)

    file_jobs = []
    for json_file in sorted(seed_dir.glob("*.json")):
        if json_file.is_file():
            file_jobs.append((json_file.stem, json_file))
            
    for dir_path in sorted(p for p in seed_dir.iterdir() if p.is_dir()):
        for json_file in sorted(dir_path.glob("*.json")):
            file_jobs.append((dir_path.name, json_file))
            
    for index_name, file_path in file_jobs:
        mapping = table_mappings.get(index_name)
        if mapping:
            print(f"Seeding {index_name} from {file_path.name} into {mapping['table']}")
            upsert_docs(file_path, mapping["table"], mapping["pk"])


def downgrade() -> None:
    pass
