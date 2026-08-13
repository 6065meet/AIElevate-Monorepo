import logging
import json
import os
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
    Update deployment status for a service in cd_commit_history.
    Called by each CI/CD pipeline after a service deployment completes.

    Flow:
    Service transitions from 'registered' (set by /ci-started) 
    to 'deployed' or 'failed' (set by this endpoint).

    Expected payload:
    {
        "commit_hash": "abc123def456",
        "service_name": "service-a",
        "status": "deployed",        // or "failed"
        "build_id": "54201"
    }
    """
    logging.info('deployment-complete endpoint called')

    try:
        # Parse request body
        req_body = req.get_json()
        logging.info(f"Received payload: {json.dumps(req_body, indent=2)}")

        # Validate required fields
        commit_hash = req_body.get('commit_hash')
        service_name = req_body.get('service_name')
        status = req_body.get('status')
        build_id = req_body.get('build_id')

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

        if not status:
            return func.HttpResponse(
                json.dumps({"status": "error", "message": "Missing required field: status"}),
                mimetype="application/json",
                status_code=400
            )

        if status not in ['deployed', 'failed']:
            return func.HttpResponse(
                json.dumps({"status": "error", "message": "Invalid status. Must be 'deployed' or 'failed'"}),
                mimetype="application/json",
                status_code=400
            )

        if not build_id:
            return func.HttpResponse(
                json.dumps({"status": "error", "message": "Missing required field: build_id"}),
                mimetype="application/json",
                status_code=400
            )

        # Connect to database
        conn = get_db_connection()
        cursor = conn.cursor()

        try:
            # Check if record exists (was /ci-started called first?)
            cursor.execute("""
                SELECT id, status FROM cd_commit_history
                WHERE commit_hash = %s AND service_name = %s
            """, (commit_hash, service_name))

            result = cursor.fetchone()

            if not result:
                logging.error(f"No record found for commit_hash={commit_hash}, service_name={service_name}")
                return func.HttpResponse(
                    json.dumps({
                        "status": "error",
                        "message": f"No record found for commit_hash={commit_hash}, service_name={service_name}. Was /ci-started called first?"
                    }),
                    mimetype="application/json",
                    status_code=404
                )

            record_id, current_status = result
            logging.info(f"Found record ID={record_id}, current status={current_status}, updating to {status}")

            # Update the record (trigger auto-updates updated_at)
            cursor.execute("""
                UPDATE cd_commit_history
                SET status = %s, build_id = %s
                WHERE commit_hash = %s AND service_name = %s
            """, (status, build_id, commit_hash, service_name))

            conn.commit()

            logging.info(f"Updated {service_name}: {current_status} → {status}, build_id={build_id}")

            # Return success response
            response_data = {
                "status": "updated",
                "commit_hash": commit_hash,
                "service_name": service_name,
                "deployment_status": status,
                "build_id": build_id,
                "previous_status": current_status
            }

            return func.HttpResponse(
                json.dumps(response_data),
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