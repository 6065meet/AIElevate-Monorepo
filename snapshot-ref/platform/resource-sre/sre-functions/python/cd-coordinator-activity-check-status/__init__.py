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
    Query cd_commit_history to get per-status counts and service list for a commit.

    Input:  { "commit_hash": "..." }
    Output: { 
        "deployed": N, 
        "failed": N, 
        "registered": N,
        "pending": N,
        "total": N, 
        "services": [...] 
    }
    """
    commit_hash = input_data.get('commit_hash')

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        # Get counts by status
        cursor.execute("""
            SELECT 
                COUNT(CASE WHEN status = 'deployed' THEN 1 END) as deployed_count,
                COUNT(CASE WHEN status = 'failed'   THEN 1 END) as failed_count,
                COUNT(CASE WHEN status = 'registered' THEN 1 END) as registered_count,
                COUNT(CASE WHEN status = 'pending'  THEN 1 END) as pending_count,
                COUNT(*)                                         as total_count
            FROM cd_commit_history
            WHERE commit_hash = %s
        """, (commit_hash,))

        result = cursor.fetchone()
        deployed, failed, registered, pending, total = result

        # Get list of all services
        cursor.execute("""
            SELECT service_name 
            FROM cd_commit_history
            WHERE commit_hash = %s
            ORDER BY service_name
        """, (commit_hash,))

        services = [row[0] for row in cursor.fetchall()]

        logging.info(f"Status for {commit_hash}: deployed={deployed}, failed={failed}, registered={registered}, pending={pending}, total={total}")

        return {
            "deployed": deployed,
            "failed": failed,
            "registered": registered,
            "pending": pending,
            "total": total,
            "services": services
        }
    finally:
        cursor.close()
        conn.close()