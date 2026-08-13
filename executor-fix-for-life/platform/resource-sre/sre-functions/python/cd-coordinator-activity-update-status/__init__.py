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
    Update cd_coordination_sessions status.

    Input:
        commit_hash   (str)  – identifies the session
        status        (str)  – new status value
        e2e_triggered (bool) – optional; set when E2E fires
        e2e_pipeline_id (str)– optional; pipeline ID from E2E trigger
    """
    commit_hash     = input_data.get('commit_hash')
    status          = input_data.get('status')
    e2e_triggered   = input_data.get('e2e_triggered')
    e2e_pipeline_id = input_data.get('e2e_pipeline_id')

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        if e2e_triggered is not None:
            cursor.execute("""
                UPDATE cd_coordination_sessions
                SET status = %s, e2e_triggered = %s, e2e_pipeline_id = %s, completed_at = NOW()
                WHERE commit_hash = %s
            """, (status, e2e_triggered, e2e_pipeline_id, commit_hash))
        else:
            cursor.execute("""
                UPDATE cd_coordination_sessions
                SET status = %s
                WHERE commit_hash = %s
            """, (status, commit_hash))

        conn.commit()
        logging.info(f"Updated session status to '{status}' for commit {commit_hash}")
        return {"success": True, "status": status}
    finally:
        cursor.close()
        conn.close()
