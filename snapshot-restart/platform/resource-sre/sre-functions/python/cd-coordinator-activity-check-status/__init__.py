import logging
import os
import psycopg2


def get_db_connection():
    """
    Create PostgreSQL database connection from environment variables
    """
    try:
        conn = psycopg2.connect(
            host=os.environ.get('PGHOST'),
            database=os.environ.get('PGDATABASE'),
            user=os.environ.get('PGUSER'),
            password=os.environ.get('PGPASSWORD'),
            port=os.environ.get('PGPORT', '5432'),
            sslmode='require'
        )
        return conn
    except Exception as e:
        logging.error(f"Database connection failed: {str(e)}")
        raise


def main(input_data: dict) -> dict:
    """
    Activity function: Check deployment status for all services.
    
    Returns counts by status and list of service names.
    
    Input:
        {
            "commit_hash": "abc123"
        }
    
    Output:
        {
            "registered": 0,
            "ci_completed": 2,
            "ci_failed": 0,
            "deployed": 3,
            "failed": 0,
            "total": 5,
            "services": ["service-api", "service-worker", ...]
        }
    """
    commit_hash = input_data.get('commit_hash')
    
    if not commit_hash:
        raise ValueError("Missing required field: commit_hash")
    
    logging.info(f"Checking deployment status for commit {commit_hash}")
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Get counts by status (all 5 possible statuses)
        cursor.execute("""
            SELECT 
                COUNT(CASE WHEN status = 'registered' THEN 1 END) as registered,
                COUNT(CASE WHEN status = 'ci_completed' THEN 1 END) as ci_completed,
                COUNT(CASE WHEN status = 'ci_failed' THEN 1 END) as ci_failed,
                COUNT(CASE WHEN status = 'deployed' THEN 1 END) as deployed,
                COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed,
                COUNT(*) as total
            FROM cd_commit_history
            WHERE commit_hash = %s
        """, (commit_hash,))
        
        result = cursor.fetchone()
        
        if result:
            registered, ci_completed, ci_failed, deployed, failed, total = result
        else:
            registered = ci_completed = ci_failed = deployed = failed = total = 0
        
        # Get list of service names
        cursor.execute("""
            SELECT service_name
            FROM cd_commit_history
            WHERE commit_hash = %s
            ORDER BY service_name
        """, (commit_hash,))
        
        services = [row[0] for row in cursor.fetchall()]
        
        logging.info(
            f"Status: registered={registered}, ci_completed={ci_completed}, "
            f"ci_failed={ci_failed}, deployed={deployed}, failed={failed}, total={total}"
        )
        
        return {
            "registered": registered,
            "ci_completed": ci_completed,
            "ci_failed": ci_failed,
            "deployed": deployed,
            "failed": failed,
            "total": total,
            "services": services
        }
        
    except Exception as e:
        logging.error(f"Database error: {str(e)}")
        raise
    finally:
        cursor.close()
        conn.close()