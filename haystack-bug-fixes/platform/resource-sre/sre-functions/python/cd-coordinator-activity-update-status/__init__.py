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
    Activity function: Update session status in cd_coordination_sessions.
    
    Can update:
    - status
    - expected_service_count (from ADO API)
    - expected_services (array, from ADO API)
    - e2e_triggered
    - e2e_pipeline_id
    - completed_at
    
    Input:
        {
            "commit_hash": "abc123",
            "status": "polling",
            "expected_service_count": 4,  # optional
            "expected_services": ["service-api", ...],  # optional
            "e2e_triggered": True,  # optional
            "e2e_pipeline_id": "54321"  # optional
        }
    """
    commit_hash = input_data.get('commit_hash')
    status = input_data.get('status')
    expected_service_count = input_data.get('expected_service_count')
    expected_services = input_data.get('expected_services')
    e2e_triggered = input_data.get('e2e_triggered')
    e2e_pipeline_id = input_data.get('e2e_pipeline_id')
    
    if not commit_hash:
        raise ValueError("Missing required field: commit_hash")
    
    logging.info(f"Updating session status: commit={commit_hash}, status={status}")
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Build dynamic UPDATE query based on provided fields
        update_fields = []
        update_values = []
        
        if status:
            update_fields.append("status = %s")
            update_values.append(status)
        
        if expected_service_count is not None:
            update_fields.append("expected_service_count = %s")
            update_values.append(expected_service_count)
        
        if expected_services is not None:
            update_fields.append("expected_services = %s")
            update_values.append(expected_services)
        
        if e2e_triggered is not None:
            update_fields.append("e2e_triggered = %s")
            update_values.append(e2e_triggered)
        
        if e2e_pipeline_id is not None:
            update_fields.append("e2e_pipeline_id = %s")
            update_values.append(e2e_pipeline_id)
        
        # Set completed_at if status is terminal
        if status in ['completed', 'failed', 'registration_failed', 'timeout']:
            update_fields.append("completed_at = NOW()")
        
        if not update_fields:
            logging.warning("No fields to update")
            return {"status": "no_changes"}
        
        # Add WHERE clause value
        update_values.append(commit_hash)
        
        # Execute update
        query = f"""
            UPDATE cd_coordination_sessions
            SET {', '.join(update_fields)}
            WHERE commit_hash = %s
        """
        
        cursor.execute(query, update_values)
        conn.commit()
        
        rows_updated = cursor.rowcount
        
        if rows_updated == 0:
            logging.warning(f"No session found for commit {commit_hash}")
            return {
                "status": "not_found",
                "commit_hash": commit_hash
            }
        
        logging.info(f"Session updated successfully: {update_fields}")
        
        result = {
            "status": "updated",
            "commit_hash": commit_hash,
            "updated_fields": len(update_fields)
        }
        
        if expected_service_count is not None:
            result["expected_service_count"] = expected_service_count
        if expected_services is not None:
            result["expected_services"] = expected_services
        
        return result
        
    except Exception as e:
        conn.rollback()
        logging.error(f"Database error: {str(e)}")
        raise
    finally:
        cursor.close()
        conn.close()