# Changelog

Version numbers must begin with 1.0.0 according to the Microsoft spec: https://learn.microsoft.com/en-us/microsoftteams/platform/resources/schema/manifest-schema#version

## v1.0.0 (2025-03-17)

### Added

- Initial release.

## v1.0.1 (2025-03-18)

### Changes

- Updated icon.
- Renamed bot service.

## v1.0.3 (2025-03-19)

### Added

- Added a custom cron timer for the daily digest notification, and disabled Azure timer trigger.

## v1.0.5 (2025-03-20)

### Changes

- Updated `README.md` to include teamsapp CLI installation and deployment instructions.

## v1.0.6 (2025-03-24)

### Added

- Implemented a restful observability endpoint for Prometheus to use later.

## v1.0.9 (2025-03-25)

### Added

- Added `apiClient.ts` for connecting to the `service-ai-gateway` and tested that it connects.

### Changes

- Now consuming the `service-ai-gateway` endpoint for daily digest notifications.

## v1.0.12 (2025-03-26)

### Changes

- Fixed the build process to ensure that `npm run build` and `teamsapp deploy` both work without failures.

## v1.0.14 (2025-03-27)

### Added

- Added `CHANGELOG.md` with relevant additions, changes, and fixes.

### Changes

- Updated `package.json` version, description, license, and author fields.
- Updated `README.md` with a copyright that's referenced in `package.json`.

## v1.0.15 (2025-05-12)

### Changes

- Renamed bot to `Revenue Recovery`.
- Added `env/.dev.env.template` and ensure it is not ignored by Git.