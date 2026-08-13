# ClusterSetupState

Location: `app/managers/setup_coordinator.py`

## Purpose

Immutable read model for setup status returned by `SetupCoordinator.read_cluster_setup_state()`.

## Fields

- `elastic_ready`, `elastic_status`, `elastic_error`
- `bootstrap_ready`, `bootstrap_status`, `bootstrap_error`
- `stale`: `true` when state is served from last-known snapshot due to Redis issues
- `cached_at_epoch_s`: timestamp of last successful fresh read

## Usage

Used by `/api/v1/product-setup/status` to provide consistent UI status payloads.
