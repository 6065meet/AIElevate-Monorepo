import logging
import os
import psycopg2


def get_db_connection():
    conn = psycopg2.connect(
        host=os.environ.get('PGHOST'),
        database=os.environ.get('PGDATABASE'),
        user=os.environ.get('PGUSER'),
        password=os.environ.get('PGPASSWORD'),
        port=os.environ.get('PGPORT', '5432'),
        sslmode='require'
    )
    return conn


def main(input_data: dict) -> dict:
    """
    Check whether E2E tests have already been triggered for this commit.
    Used as an idempotency guard before firing the E2E pipeline.

    Input:  { "commit_hash": "..." }
    Output: { "already_triggered": true|false }
    """
    commit_hash = input_data.get('commit_hash')

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute("""
            SELECT e2e_triggered FROM cd_coordination_sessions
            WHERE commit_hash = %s
        """, (commit_hash,))

        result = cursor.fetchone()
        already_triggered = result[0] if result else False

        logging.info(f"Idempotency check for {commit_hash}: e2e_triggered={already_triggered}")

        return {"already_triggered": already_triggered}
    finally:
        cursor.close()
        conn.close()
