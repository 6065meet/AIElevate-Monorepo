import logging
import json
import os
from datetime import datetime, timedelta
import azure.functions as func
import azure.durable_functions as df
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


async def main(req: func.HttpRequest, starter: str) -> func.HttpResponse:
    """
    Create coordination session and start orchestrator.
    Called by GitHub Action after PR merge.
    
    Services will register themselves via /ci-started when their pipelines start.

    Expected payload:
    {
        "commit_hash": "abc123def456",
        "pr_number": 5420
    }
    """
    logging.info('cd-coordinator endpoint called')

    try:
        # Parse request body
        req_body = req.get_json()
        logging.info(f"Received payload: {json.dumps(req_body, indent=2)}")

        # Validate required fields
        commit_hash = req_body.get('commit_hash')
        pr_number = req_body.get('pr_number')

        if not commit_hash:
            return func.HttpResponse(
                json.dumps({"status": "error", "message": "Missing required field: commit_hash"}),
                mimetype="application/json",
                status_code=400
            )

        if not pr_number:
            return func.HttpResponse(
                json.dumps({"status": "error", "message": "Missing required field: pr_number"}),
                mimetype="application/json",
                status_code=400
            )

        # --- Create coordination session ---
        conn = get_db_connection()
        cursor = conn.cursor()

        try:
            # Calculate timeout (20 minutes from now)
            timeout_at = datetime.utcnow() + timedelta(minutes=20)

            # Insert session with status 'waiting_for_registration'
            cursor.execute("""
                INSERT INTO cd_coordination_sessions 
                (commit_hash, pr_number, status, timeout_at)
                VALUES (%s, %s, 'waiting_for_registration', %s)
                ON CONFLICT (commit_hash) DO NOTHING
            """, (commit_hash, pr_number, timeout_at))

            conn.commit()
            logging.info(f"Created session for commit {commit_hash}, PR #{pr_number}")

        except Exception as db_error:
            conn.rollback()
            logging.error(f"Database error: {str(db_error)}")
            return func.HttpResponse(
                json.dumps({"status": "error", "message": f"Database error: {str(db_error)}"}),
                mimetype="application/json",
                status_code=500
            )
        finally:
            cursor.close()
            conn.close()

        # --- Start orchestration ---
        client = df.DurableOrchestrationClient(starter)

        instance_id = await client.start_new(
            "cd-coordinator-orchestrator",
            client_input={
                "commit_hash": commit_hash,
                "pr_number": pr_number
            }
        )

        logging.info(f"Started orchestration with ID: {instance_id}")

        # Return immediate response
        response_data = {
            "status": "coordinator_started",
            "commit_hash": commit_hash,
            "pr_number": pr_number,
            "orchestration_id": instance_id,
            "message": "Coordination process started. Waiting 5 min for service registrations, then polling for up to 20 minutes."
        }

        return func.HttpResponse(
            json.dumps(response_data),
            mimetype="application/json",
            status_code=200
        )

    except ValueError as e:
        logging.error(f"Invalid JSON in request body: {str(e)}")
        return func.HttpResponse(
            json.dumps({"status": "error", "message": "Invalid JSON"}),
            mimetype="application/json",
            status_code=400
        )
    except Exception as e:
        logging.error(f"Unexpected error: {str(e)}")
        return func.HttpResponse(
            json.dumps({"status": "error", "message": str(e)}),
            mimetype="application/json",
            status_code=500
        )