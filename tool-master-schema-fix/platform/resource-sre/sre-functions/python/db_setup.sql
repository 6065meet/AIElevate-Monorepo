-- CD Coordination System - Complete Database Setup (Fresh Install)
-- Version: 4.0.0 - ADO Integration
-- Run this script to create all tables, constraints, triggers from scratch

-- ============================================================================
-- CLEANUP (if running on existing database)
-- ============================================================================

DROP TABLE IF EXISTS cd_commit_history CASCADE;
DROP TABLE IF EXISTS cd_coordination_sessions CASCADE;
DROP FUNCTION IF EXISTS update_cd_commit_history_updated_at() CASCADE;

-- ============================================================================
-- TABLE: cd_coordination_sessions
-- ============================================================================

CREATE TABLE cd_coordination_sessions (
    commit_hash VARCHAR(40) PRIMARY KEY,
    pr_number INTEGER NOT NULL,
    status VARCHAR(30) NOT NULL,
    expected_service_count INTEGER,
    expected_services TEXT[],
    e2e_triggered BOOLEAN DEFAULT FALSE,
    e2e_pipeline_id VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    timeout_at TIMESTAMP NOT NULL,
    completed_at TIMESTAMP
);

-- Status constraint with new states
ALTER TABLE cd_coordination_sessions
ADD CONSTRAINT chk_status
CHECK (status IN (
    'waiting_for_ado_queue',
    'waiting_for_registration',
    'polling',
    'completed',
    'failed',
    'registration_failed',
    'timeout'
));

COMMENT ON TABLE cd_coordination_sessions IS 'Tracks overall coordination state per commit';
COMMENT ON COLUMN cd_coordination_sessions.commit_hash IS 'Git commit SHA (primary key)';
COMMENT ON COLUMN cd_coordination_sessions.pr_number IS 'GitHub Pull Request number';
COMMENT ON COLUMN cd_coordination_sessions.status IS 'Current coordination status';
COMMENT ON COLUMN cd_coordination_sessions.expected_service_count IS 'Number of services queued in ADO (from API)';
COMMENT ON COLUMN cd_coordination_sessions.expected_services IS 'List of service names queued in ADO';
COMMENT ON COLUMN cd_coordination_sessions.e2e_triggered IS 'TRUE when E2E tests are triggered';
COMMENT ON COLUMN cd_coordination_sessions.e2e_pipeline_id IS 'ADO build ID for E2E test run';
COMMENT ON COLUMN cd_coordination_sessions.timeout_at IS 'Absolute timeout (20 min from creation)';
COMMENT ON COLUMN cd_coordination_sessions.completed_at IS 'Timestamp when coordination finished';

-- ============================================================================
-- TABLE: cd_commit_history
-- ============================================================================

CREATE TABLE cd_commit_history (
    id SERIAL PRIMARY KEY,
    commit_hash VARCHAR(40) NOT NULL,
    service_name VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL,
    ci_build_id VARCHAR(50),
    cd_build_id VARCHAR(50),
    pr_number INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(commit_hash, service_name)
);

-- Status constraint
ALTER TABLE cd_commit_history
ADD CONSTRAINT chk_history_status
CHECK (status IN (
    'registered',
    'ci_completed',
    'ci_failed',
    'deployed',
    'failed'
));

COMMENT ON TABLE cd_commit_history IS 'Tracks individual service deployment status per commit';
COMMENT ON COLUMN cd_commit_history.id IS 'Auto-incrementing primary key';
COMMENT ON COLUMN cd_commit_history.commit_hash IS 'Git commit SHA';
COMMENT ON COLUMN cd_commit_history.service_name IS 'Service name (e.g., service-api)';
COMMENT ON COLUMN cd_commit_history.status IS 'Service deployment status';
COMMENT ON COLUMN cd_commit_history.ci_build_id IS 'CI pipeline build ID (tests + Docker)';
COMMENT ON COLUMN cd_commit_history.cd_build_id IS 'CD pipeline build ID (deployment)';
COMMENT ON COLUMN cd_commit_history.pr_number IS 'GitHub Pull Request number';

-- ============================================================================
-- TRIGGER: Auto-update updated_at on cd_commit_history
-- ============================================================================

CREATE OR REPLACE FUNCTION update_cd_commit_history_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_cd_commit_history_updated_at
    BEFORE UPDATE ON cd_commit_history
    FOR EACH ROW
    EXECUTE FUNCTION update_cd_commit_history_updated_at();

-- ============================================================================
-- INDEXES (for performance)
-- ============================================================================

-- Sessions
CREATE INDEX idx_sessions_commit_hash ON cd_coordination_sessions(commit_hash);
CREATE INDEX idx_sessions_status ON cd_coordination_sessions(status);
CREATE INDEX idx_sessions_created_at ON cd_coordination_sessions(created_at DESC);

-- History
CREATE INDEX idx_history_commit_hash ON cd_commit_history(commit_hash);
CREATE INDEX idx_history_commit_service ON cd_commit_history(commit_hash, service_name);
CREATE INDEX idx_history_status ON cd_commit_history(status);
CREATE INDEX idx_history_created_at ON cd_commit_history(created_at DESC);

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Verify cd_coordination_sessions structure
SELECT 
    column_name, 
    data_type, 
    character_maximum_length,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'cd_coordination_sessions'
ORDER BY ordinal_position;

-- Verify cd_coordination_sessions constraints
SELECT 
    conname as constraint_name,
    pg_get_constraintdef(oid) as definition
FROM pg_constraint
WHERE conrelid = 'cd_coordination_sessions'::regclass
  AND contype = 'c'
ORDER BY conname;

-- Verify cd_commit_history structure
SELECT 
    column_name, 
    data_type, 
    character_maximum_length,
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'cd_commit_history'
ORDER BY ordinal_position;

-- Verify cd_commit_history constraints
SELECT 
    conname as constraint_name,
    pg_get_constraintdef(oid) as definition
FROM pg_constraint
WHERE conrelid = 'cd_commit_history'::regclass
  AND contype = 'c'
ORDER BY conname;

-- Verify trigger
SELECT 
    trigger_name,
    event_manipulation,
    event_object_table,
    action_statement
FROM information_schema.triggers
WHERE event_object_table = 'cd_commit_history'
ORDER BY trigger_name;

-- Verify indexes
SELECT 
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE tablename IN ('cd_coordination_sessions', 'cd_commit_history')
ORDER BY tablename, indexname;

-- ============================================================================
-- STATUS STATE MACHINE REFERENCE
-- ============================================================================

/*
Session Status Flow:

waiting_for_ado_queue     (Initial: 0-60s, waiting to query ADO API)
    ↓
waiting_for_registration  (60s-15min, waiting for services to register)
    ↓ (all expected services registered)
polling                   (Waiting for deployments to complete)
    ↓
completed                 (All services deployed, E2E triggered)
failed                    (One or more services failed deployment)
registration_failed       (Services never registered within 15 min)
timeout                   (20-minute overall timeout reached)

Service Status Flow:

(does not exist)
    ↓ (/ci-started called)
registered                (CI pipeline started)
    ↓ (/deployment-complete called by CI)
ci_completed              (CI succeeded: tests passed, Docker built)
ci_failed                 (CI failed: tests or Docker failed)
    ↓ (/deployment-complete called by CD - only if CI succeeded)
deployed                  (CD succeeded: successfully deployed)
failed                    (CD failed: deployment failed)
*/

-- ============================================================================
-- SETUP COMPLETE
-- ============================================================================

SELECT 'Database setup complete! Tables created with ADO integration support.' as status;
SELECT 'New columns: expected_service_count, expected_services' as changes;
SELECT 'New states: waiting_for_ado_queue, registration_failed' as states;