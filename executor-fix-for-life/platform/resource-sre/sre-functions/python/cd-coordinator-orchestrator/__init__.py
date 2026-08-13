import logging
import azure.durable_functions as df
from datetime import timedelta


def orchestrator_function(context: df.DurableOrchestrationContext):
    """
    Orchestrator function that manages the CD coordination workflow.

    Workflow:
    1. Status already set to 'waiting_for_registration' by starter
    2. Sleep 5 minutes (registration window - let pipelines register via /ci-started)
    3. Query how many services registered
    4. If zero services -> fail immediately
    5. Update status to 'polling'
    6. Poll every 60 seconds for up to 20 minutes
    7. On all deployed -> trigger E2E via Logic App
    8. On any failure -> notify via Logic App
    9. On timeout -> notify via Logic App
    """

    # Get input from starter
    input_data = context.get_input()
    commit_hash = input_data.get('commit_hash')
    pr_number = input_data.get('pr_number')

    logging.info(f"Orchestrator started for commit {commit_hash}, PR #{pr_number}")

    # --- Step 1: Registration window (5 minutes) ---
    logging.info("Sleeping for 5 minutes to allow service registrations...")
    yield context.create_timer(context.current_utc_datetime + timedelta(minutes=5))

    # --- Step 2: Check how many services registered ---
    status_result = yield context.call_activity(
        "cd-coordinator-activity-check-status",
        {"commit_hash": commit_hash}
    )

    total = status_result.get('total', 0)
    services = status_result.get('services', [])

    logging.info(f"Registration window closed: {total} service(s) registered for commit {commit_hash}")

    # If zero services registered -> fail immediately
    if total == 0:
        logging.error(f"No services registered for commit {commit_hash}")

        yield context.call_activity(
            "cd-coordinator-activity-update-status",
            {
                "commit_hash": commit_hash,
                "status": "failed"
            }
        )

        # Notify via Logic App
        yield context.call_activity(
            "cd-coordinator-activity-trigger-e2e",
            {
                "commit_hash": commit_hash,
                "pr_number": pr_number,
                "status": "failed",
                "message": f"No services registered for commit {commit_hash} (PR #{pr_number}). Check if ADO pipelines triggered.",
                "services": []
            }
        )

        return {
            "commit_hash": commit_hash,
            "status": "failed_no_services"
        }

    # --- Step 3: Update status to 'polling' ---
    yield context.call_activity(
        "cd-coordinator-activity-update-status",
        {
            "commit_hash": commit_hash,
            "status": "polling"
        }
    )

    # --- Step 4: Polling loop (20 minutes max) ---
    max_duration_minutes = 20
    poll_interval_seconds = 60
    start_time = context.current_utc_datetime

    logging.info(f"Starting polling loop for {total} service(s)...")

    while True:
        current_time = context.current_utc_datetime
        elapsed = (current_time - start_time).total_seconds()

        # Check timeout (20 minutes)
        if elapsed >= (max_duration_minutes * 60):
            logging.warning(f"Timeout reached for commit {commit_hash}")

            yield context.call_activity(
                "cd-coordinator-activity-update-status",
                {
                    "commit_hash": commit_hash,
                    "status": "timeout"
                }
            )

            # Call Logic App (sends Slack timeout notification, skips E2E)
            yield context.call_activity(
                "cd-coordinator-activity-trigger-e2e",
                {
                    "commit_hash": commit_hash,
                    "pr_number": pr_number,
                    "status": "timeout",
                    "message": f"Deployment TIMEOUT for commit {commit_hash} (PR #{pr_number})",
                    "services": services
                }
            )

            break

        # --- Get current deployment status ---
        status_result = yield context.call_activity(
            "cd-coordinator-activity-check-status",
            {"commit_hash": commit_hash}
        )

        deployed = status_result.get('deployed', 0)
        failed = status_result.get('failed', 0)
        pending = status_result.get('pending', 0)
        registered = status_result.get('registered', 0)
        total = status_result.get('total', 0)
        services = status_result.get('services', [])

        logging.info(f"Poll: elapsed={elapsed:.0f}s, deployed={deployed}/{total}, failed={failed}, registered={registered}, pending={pending}")

        # --- Decision logic ---

        if failed > 0:
            # ANY failure -> stop immediately and alert
            logging.error(f"Deployment failure detected for commit {commit_hash}")

            yield context.call_activity(
                "cd-coordinator-activity-update-status",
                {
                    "commit_hash": commit_hash,
                    "status": "failed"
                }
            )

            # Call Logic App (sends Slack failure notification, skips E2E)
            yield context.call_activity(
                "cd-coordinator-activity-trigger-e2e",
                {
                    "commit_hash": commit_hash,
                    "pr_number": pr_number,
                    "status": "failed",
                    "message": f"Deployment FAILED for commit {commit_hash} (PR #{pr_number}) - {failed} service(s) failed",
                    "services": services
                }
            )

            break

        elif deployed == total and total > 0:
            # ALL deployed -> idempotency check -> trigger E2E -> success
            logging.info(f"All {total} services deployed for commit {commit_hash}")

            # Idempotency guard: don't trigger E2E twice for same commit
            idempotency_check = yield context.call_activity(
                "cd-coordinator-activity-check-idempotency",
                {"commit_hash": commit_hash}
            )

            if idempotency_check.get('already_triggered'):
                logging.warning(f"E2E already triggered for {commit_hash}, skipping")
                break

            # Call Logic App (triggers E2E tests + sends Slack success notification)
            # LA response contains the Azure DevOps build ID for the E2E pipeline
            e2e_result = yield context.call_activity(
                "cd-coordinator-activity-trigger-e2e",
                {
                    "commit_hash": commit_hash,
                    "pr_number": pr_number,
                    "status": "completed",
                    "message": f"All services deployed for commit {commit_hash} (PR #{pr_number})",
                    "services": services
                }
            )

            # Extract build ID from LA response and truncate to 50 chars (DB column limit)
            e2e_pipeline_id = str(e2e_result.get('e2e_pipeline_id', 'unknown'))[:50]

            logging.info(f"E2E pipeline build ID: {e2e_pipeline_id}")

            # Update session: completed + e2e triggered with build ID
            yield context.call_activity(
                "cd-coordinator-activity-update-status",
                {
                    "commit_hash": commit_hash,
                    "status": "completed",
                    "e2e_triggered": True,
                    "e2e_pipeline_id": e2e_pipeline_id
                }
            )

            break

        else:
            # Still waiting -> either 'registered' or 'pending'
            # (registered = CI started but deployment not complete yet)
            logging.info(f"Still waiting: {registered} registered, {pending} pending")
            next_check = context.current_utc_datetime + timedelta(seconds=poll_interval_seconds)
            yield context.create_timer(next_check)

    logging.info(f"Orchestration completed for commit {commit_hash}")

    return {
        "commit_hash": commit_hash,
        "status": "orchestration_complete"
    }


main = df.Orchestrator.create(orchestrator_function)