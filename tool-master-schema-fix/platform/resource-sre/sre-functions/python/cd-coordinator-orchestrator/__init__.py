import logging
import os
import azure.durable_functions as df
from datetime import timedelta


def orchestrator_function(context: df.DurableOrchestrationContext):
    """
    Orchestrator function that manages the CD coordination workflow with ADO integration.

    Workflow:
    1. Wait for ADO to queue builds (configurable delay, default 5 min)
    2. Query ADO API to get expected services (with retries if 0 results)
    3. Wait for services to register (configurable window, default 15 min)
    4. Poll for deployments (up to configured timeout)
    5. Trigger E2E when all services deployed, or fail on timeout/errors

    Status Flow Per Service:
    registered → ci_completed/ci_failed → deployed/failed

    ADO Query Retry Logic:
    - GH action guarantees coordinator is only called when trackable files changed
    - Therefore 0 results from ADO = ADO not ready yet, not a legitimate case
    - Retry up to 3 times (1 min apart) before declaring failure
    """

    # Get input from starter
    input_data = context.get_input()
    commit_hash = input_data.get('commit_hash')
    pr_number = input_data.get('pr_number')

    # Get configuration from environment
    ado_queue_delay = int(os.environ.get('ADO_QUEUE_DELAY', '5'))       # minutes - wait before first ADO query
    registration_window = int(os.environ.get('REGISTRATION_WINDOW', '15'))  # minutes
    deployment_timeout = int(os.environ.get('DEPLOYMENT_TIMEOUT', '20'))    # minutes

    # ADO query retry configuration (hardcoded - not configurable by design)
    # After initial ADO_QUEUE_DELAY wait, retry up to 3 times (1 min apart)
    # before declaring ADO query failure
    ado_query_max_retries = 3
    ado_query_retry_interval_seconds = 60

    start_time = context.current_utc_datetime

    logging.info(f"Orchestrator started for commit {commit_hash}, PR #{pr_number}")
    logging.info(f"Config: ADO delay={ado_queue_delay}min, Registration={registration_window}min, Deployment={deployment_timeout}min")

    # =========================================================================
    # PHASE 1: Wait for ADO to queue builds
    # =========================================================================

    yield context.call_activity(
        "cd-coordinator-activity-update-status",
        {
            "commit_hash": commit_hash,
            "status": "waiting_for_ado_queue"
        }
    )

    logging.info(f"Waiting {ado_queue_delay} minute(s) for ADO to queue builds...")
    yield context.create_timer(context.current_utc_datetime + timedelta(minutes=ado_queue_delay))

    # =========================================================================
    # PHASE 2: Query ADO for expected services (with retries)
    #
    # GH action only calls coordinator when trackable files changed.
    # Therefore 0 results = ADO not ready yet. Retry before failing.
    # =========================================================================

    logging.info("Querying ADO API for expected services...")

    expected_services = []
    expected_count = 0
    ado_query_attempt = 0

    while True:
        ado_query_attempt += 1
        logging.info(f"ADO query attempt {ado_query_attempt}/{ado_query_max_retries + 1}")

        try:
            ado_result = yield context.call_activity(
                "cd-coordinator-activity-query-ado",
                {"commit_hash": commit_hash}
            )

            expected_services = ado_result.get('expected_services', [])
            expected_count = ado_result.get('expected_count', 0)

            logging.info(f"ADO returned {expected_count} services: {expected_services}")

        except Exception as e:
            logging.error(f"ADO API call failed on attempt {ado_query_attempt}: {str(e)}")

            # ADO API itself failed (network, auth, etc.) - fail immediately, no retries
            yield context.call_activity(
                "cd-coordinator-activity-update-status",
                {
                    "commit_hash": commit_hash,
                    "status": "failed"
                }
            )

            yield context.call_activity(
                "cd-coordinator-activity-trigger-e2e",
                {
                    "commit_hash": commit_hash,
                    "pr_number": pr_number,
                    "status": "failed",
                    "message": f"ADO API call failed: {str(e)}. Cannot determine expected services.",
                    "services": []
                }
            )

            return {"status": "failed", "reason": "ado_api_failure"}

        # Got results - move forward
        if expected_count > 0:
            logging.info(f"✅ ADO query successful - {expected_count} services found on attempt {ado_query_attempt}")
            break

        # Got 0 results - check if retries exhausted
        if ado_query_attempt > ado_query_max_retries:
            logging.error(
                f"ADO returned 0 services after {ado_query_attempt} attempts. "
                f"GH action confirmed trackable files changed - this is an ADO issue."
            )

            yield context.call_activity(
                "cd-coordinator-activity-update-status",
                {
                    "commit_hash": commit_hash,
                    "status": "registration_failed"
                }
            )

            message = (
                f"❌ ADO QUERY FAILED - 0 SERVICES RETURNED\n\n"
                f"Commit: {commit_hash}\n"
                f"PR: #{pr_number}\n\n"
                f"ADO returned 0 queued services after {ado_query_attempt} attempts "
                f"({ado_queue_delay} min initial wait + {ado_query_max_retries} retries x {ado_query_retry_interval_seconds}s)\n\n"
                f"GH action confirmed trackable files were changed - ADO should have queued builds.\n\n"
                f"Possible causes:\n"
                f"- ADO pipeline triggers misconfigured\n"
                f"- ADO agent pool issues\n"
                f"- Build definitions missing for affected services\n\n"
                f"Action required: @sre-team - Check ADO pipeline triggers for commit {commit_hash}"
            )

            yield context.call_activity(
                "cd-coordinator-activity-trigger-e2e",
                {
                    "commit_hash": commit_hash,
                    "pr_number": pr_number,
                    "status": "registration_failed",
                    "message": message,
                    "services": []
                }
            )

            return {"status": "registration_failed", "reason": "ado_returned_zero_services"}

        # Retry after wait
        logging.warning(
            f"ADO returned 0 services on attempt {ado_query_attempt}. "
            f"Retrying in {ado_query_retry_interval_seconds}s "
            f"({ado_query_max_retries - ado_query_attempt + 1} retries remaining)..."
        )
        yield context.create_timer(
            context.current_utc_datetime + timedelta(seconds=ado_query_retry_interval_seconds)
        )

    # Store expected services in database and move to registration phase
    yield context.call_activity(
        "cd-coordinator-activity-update-status",
        {
            "commit_hash": commit_hash,
            "status": "waiting_for_registration",
            "expected_service_count": expected_count,
            "expected_services": expected_services
        }
    )

    # =========================================================================
    # PHASE 3: Registration window - wait for services to register
    # =========================================================================

    logging.info(f"Starting {registration_window} minute registration window...")
    registration_deadline = context.current_utc_datetime + timedelta(minutes=registration_window)

    while context.current_utc_datetime < registration_deadline:
        status_result = yield context.call_activity(
            "cd-coordinator-activity-check-status",
            {"commit_hash": commit_hash}
        )

        registered_services = status_result.get('services', [])

        # Filter to only expected services
        registered_expected = [s for s in registered_services if s in expected_services]
        registered_expected_count = len(registered_expected)

        missing = set(expected_services) - set(registered_expected)

        logging.info(f"Registration: {registered_expected_count}/{expected_count} expected services registered")

        if missing:
            logging.info(f"Still waiting for: {list(missing)}")
            time_remaining = (registration_deadline - context.current_utc_datetime).total_seconds() / 60
            logging.info(f"Time remaining: {time_remaining:.1f} minutes")

        # All expected services registered - exit window early
        if registered_expected_count == expected_count:
            logging.info(f"✅ All {expected_count} expected services registered")
            break

        yield context.create_timer(context.current_utc_datetime + timedelta(seconds=60))

    # Check if registration completed or timed out
    final_status = yield context.call_activity(
        "cd-coordinator-activity-check-status",
        {"commit_hash": commit_hash}
    )

    registered_services = final_status.get('services', [])
    registered_expected = [s for s in registered_services if s in expected_services]
    missing = set(expected_services) - set(registered_expected)

    if missing:
        logging.error(f"Registration timeout: {len(missing)} services never registered: {list(missing)}")

        yield context.call_activity(
            "cd-coordinator-activity-update-status",
            {
                "commit_hash": commit_hash,
                "status": "registration_failed"
            }
        )

        message = (
            f"❌ REGISTRATION FAILED\n\n"
            f"Expected services (from ADO): {expected_count}\n"
            f"- {', '.join(expected_services)}\n\n"
            f"Registered services: {len(registered_expected)}\n"
            f"- {', '.join(registered_expected) if registered_expected else '(none)'}\n\n"
            f"Missing services: {len(missing)}\n"
            f"- {', '.join(missing)}\n\n"
            f"Root cause: ADO agent starvation - builds queued but never started\n"
            f"Action required: @sre-team - Request more ADO agents"
        )

        yield context.call_activity(
            "cd-coordinator-activity-trigger-e2e",
            {
                "commit_hash": commit_hash,
                "pr_number": pr_number,
                "status": "registration_failed",
                "message": message,
                "services": registered_expected
            }
        )

        return {"status": "registration_failed", "missing": list(missing)}

    # =========================================================================
    # PHASE 4: All services registered - poll for deployments
    # =========================================================================

    logging.info(f"All {expected_count} services registered - moving to deployment polling")

    yield context.call_activity(
        "cd-coordinator-activity-update-status",
        {
            "commit_hash": commit_hash,
            "status": "polling"
        }
    )

    deployment_deadline = start_time + timedelta(minutes=deployment_timeout)

    while context.current_utc_datetime < deployment_deadline:
        status_result = yield context.call_activity(
            "cd-coordinator-activity-check-status",
            {"commit_hash": commit_hash}
        )

        # Get actual counts from database (all 5 statuses)
        registered = status_result.get('registered', 0)
        ci_completed = status_result.get('ci_completed', 0)
        ci_failed = status_result.get('ci_failed', 0)
        deployed = status_result.get('deployed', 0)
        failed = status_result.get('failed', 0)

        logging.info(
            f"Deployment status: registered={registered}, ci_completed={ci_completed}, "
            f"ci_failed={ci_failed}, deployed={deployed}, failed={failed} (need {expected_count} deployed)"
        )

        # Check for failures (CI or CD)
        if ci_failed > 0 or failed > 0:
            total_failures = ci_failed + failed
            logging.error(f"Deployment failure detected: {ci_failed} CI failures, {failed} CD failures")

            yield context.call_activity(
                "cd-coordinator-activity-update-status",
                {
                    "commit_hash": commit_hash,
                    "status": "failed"
                }
            )

            yield context.call_activity(
                "cd-coordinator-activity-trigger-e2e",
                {
                    "commit_hash": commit_hash,
                    "pr_number": pr_number,
                    "status": "failed",
                    "message": f"Deployment FAILED - {total_failures} service(s) failed ({ci_failed} CI, {failed} CD)",
                    "services": expected_services
                }
            )

            return {"status": "failed", "reason": "deployment_failure"}

        # Check if all deployed
        if deployed == expected_count:
            logging.info(f"✅ All {expected_count} services deployed")

            # Idempotency check - prevent double E2E trigger
            idempotency_check = yield context.call_activity(
                "cd-coordinator-activity-check-idempotency",
                {"commit_hash": commit_hash}
            )

            if idempotency_check.get('already_triggered'):
                logging.warning(f"E2E already triggered for {commit_hash}, skipping")
                return {"status": "completed", "reason": "already_triggered"}

            # Trigger E2E tests
            e2e_result = yield context.call_activity(
                "cd-coordinator-activity-trigger-e2e",
                {
                    "commit_hash": commit_hash,
                    "pr_number": pr_number,
                    "status": "completed",
                    "message": f"All {expected_count} services deployed successfully. Triggering E2E tests.",
                    "services": expected_services
                }
            )

            e2e_pipeline_id = str(e2e_result.get('e2e_pipeline_id', 'unknown'))[:50]

            yield context.call_activity(
                "cd-coordinator-activity-update-status",
                {
                    "commit_hash": commit_hash,
                    "status": "completed",
                    "e2e_triggered": True,
                    "e2e_pipeline_id": e2e_pipeline_id
                }
            )

            return {"status": "completed", "e2e_pipeline_id": e2e_pipeline_id}

        yield context.create_timer(context.current_utc_datetime + timedelta(seconds=60))

    # =========================================================================
    # PHASE 5: Deployment timeout
    # =========================================================================

    logging.warning("Deployment timeout reached")

    yield context.call_activity(
        "cd-coordinator-activity-update-status",
        {
            "commit_hash": commit_hash,
            "status": "timeout"
        }
    )

    yield context.call_activity(
        "cd-coordinator-activity-trigger-e2e",
        {
            "commit_hash": commit_hash,
            "pr_number": pr_number,
            "status": "timeout",
            "message": f"Deployment TIMEOUT - not all services deployed within {deployment_timeout} minutes",
            "services": expected_services
        }
    )

    return {"status": "timeout"}


main = df.Orchestrator.create(orchestrator_function)