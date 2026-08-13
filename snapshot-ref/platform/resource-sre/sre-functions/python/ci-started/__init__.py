import logging
import json
import os
import time
import azure.functions as func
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


def main(req: func.HttpRequest) -> func.HttpResponse:
    """
    Register a service deployment start in cd_commit_history.
    Called by each ADO pipeline at the START of deployment.

    Flow:
    1. Poll cd_coordination_sessions for this commit (max 2 min, every 10 sec)
    2. If pr_number is 0 or not provided, look it up from the session
    3. If session not found after 2 min -> 404
    4. If service already registered for this commit -> 409
    5. Create row in cd_commit_history with status 'registered' -> 200

    Expected payload:
    {
        "commit_hash": "abc123def456",
        "service_name": "service-ai-claim",
        "pr_number": 0  // optional, will be looked up from session if 0
    }
    """
    logging.info('ci-started endpoint called')

    try:
        # Parse request body
        req_body = req.get_json()
        logging.info(f"Received payload: {json.dumps(req_body, indent=2)}")

        # Validate required fields
        commit_hash = req_body.get('commit_hash')
        service_name = req_body.get('service_name')
        pr_number = req_body.get('pr_number', 0)

        if not commit_hash:
            return func.HttpResponse(
                json.dumps({"status": "error", "message": "Missing required field: commit_hash"}),
                mimetype="application/json",
                status_code=400
            )

        if not service_name:
            return func.HttpResponse(
                json.dumps({"status": "error", "message": "Missing required field: service_name"}),
                mimetype="application/json",
                status_code=400
            )

        # --- Poll for session (max 2 min, every 10 sec) ---
        max_wait_seconds = 120
        poll_interval_seconds = 10
        elapsed = 0
        session_found = False
        session_pr_number = None

        logging.info(f"Polling for session: commit={commit_hash}, service={service_name}")

        while elapsed < max_wait_seconds:
            conn = get_db_connection()
            cursor = conn.cursor()

            try:
                cursor.execute("""
                    SELECT pr_number FROM cd_coordination_sessions
                    WHERE commit_hash = %s
                """, (commit_hash,))

                result = cursor.fetchone()

                if result:
                    session_found = True
                    session_pr_number = result[0]
                    logging.info(f"Session found for commit {commit_hash}, pr_number={session_pr_number}")
                    break

            finally:
                cursor.close()
                conn.close()

            logging.info(f"Session not found yet, waiting {poll_interval_seconds}s (elapsed={elapsed}s)")
            time.sleep(poll_interval_seconds)
            elapsed += poll_interval_seconds

        # Session never appeared
        if not session_found:
            logging.error(f"No session found for commit {commit_hash} after {max_wait_seconds}s")
            return func.HttpResponse(
                json.dumps({
                    "status": "error",
                    "message": f"No coordination session found for commit_hash={commit_hash}. Was /cd-coordinator called first?"
                }),
                mimetype="application/json",
                status_code=404
            )

        # Use PR number from session if pipeline sent 0 or None
        if not pr_number or pr_number == 0:
            pr_number = session_pr_number
            logging.info(f"Using PR number from session: {pr_number}")

        # --- Check if service already registered for this commit ---
        conn = get_db_connection()
        cursor = conn.cursor()

        try:
            cursor.execute("""
                SELECT id FROM cd_commit_history
                WHERE commit_hash = %s AND service_name = %s
            """, (commit_hash, service_name))

            existing = cursor.fetchone()

            if existing:
                logging.warning(f"Service {service_name} already registered for commit {commit_hash}")
                return func.HttpResponse(
                    json.dumps({
                        "status": "error",
                        "message": f"Service {service_name} already registered for commit {commit_hash}. Manual pipeline runs are not allowed."
                    }),
                    mimetype="application/json",
                    status_code=409
                )

            # --- Create history row ---
            cursor.execute("""
                INSERT INTO cd_commit_history
                (commit_hash, service_name, pr_number, status)
                VALUES (%s, %s, %s, 'registered')
            """, (commit_hash, service_name, pr_number))

            conn.commit()

            logging.info(f"Registered service {service_name} for commit {commit_hash}, PR #{pr_number}")

            return func.HttpResponse(
                json.dumps({
                    "status": "registered",
                    "commit_hash": commit_hash,
                    "service_name": service_name,
                    "pr_number": pr_number
                }),
                mimetype="application/json",
                status_code=200
            )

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