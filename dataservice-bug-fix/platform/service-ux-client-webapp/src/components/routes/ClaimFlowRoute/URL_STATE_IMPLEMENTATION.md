# Claim Flow URL State Management Implementation

## Overview

This implementation embeds claim flow route's sort, page, page size, enabled filters, and search term into the URL, making links shareable and ensuring the URL is the source of truth that overrides localStorage persistence.

## Key Features

✅ **URL-driven state management** - All table state is now synchronized with the URL
✅ **Shareable links** - URLs contain all necessary parameters to restore the exact view
✅ **URL as source of truth** - URL parameters override localStorage settings
✅ **DRY implementation** - Shared schema across all route files
✅ **Type safety** - Full TypeScript support with Zod validation

## Files Created/Modified

### New Files
- `src/components/routes/ClaimFlowRoute/schemas.ts` - Shared Zod schema for URL validation
- `src/components/routes/ClaimFlowRoute/urlStateUtils.ts` - Utility functions for URL/state conversion
- `src/components/routes/ClaimFlowRoute/hooks/useClaimFlowUrlState.ts` - Hook for URL state synchronization

### Modified Files
- `src/routes/claim-flow/index.tsx` - Updated to use shared schema
- `src/routes/claim-flow/$id/route.tsx` - Updated to use shared schema
- `src/routes/claim-flow/$id/$tab/route.tsx` - Updated to use shared schema
- `src/stores/ClaimFlowStore.ts` - Added URL state management methods
- `src/components/routes/ClaimFlowRoute/ClaimFlowRoute.tsx` - Integrated URL state management
- `src/components/routes/ClaimFlowRoute/hooks/index.ts` - Export new hook

## URL Parameters Supported

### Pagination
- `page` - Current page number (1-based)
- `pageSize` - Items per page (10-500)

### Search
- `search` - Search term

### Sorting
- `sort` - Field to sort by
- `sortOrder` - Sort direction ('asc' or 'desc')

### Filters
- `patientNames[]` - Selected patient names
- `claimIds[]` - Selected claim IDs
- `patientIds[]` - Selected patient IDs
- `payers[]` - Selected payers
- `claimStatuses[]` - Selected claim statuses
- `encounterIds[]` - Selected encounter IDs
- `lastUpdatedFrom` - Start date for last updated filter (ISO string)
- `lastUpdatedTo` - End date for last updated filter (ISO string)
- `potentialRevenueRange` - Selected potential revenue range

### UI State
- `print` - Print mode flag

**Note:** Filter visibility is automatically determined based on filter values in the URL - filters with values are automatically shown, while empty filters remain hidden.

## Implementation Details

### URL State Synchronization
- **URL as source of truth**: If URL contains parameters, they override localStorage and are applied to store
- **Auto-populate empty URLs**: When navigating to `/claim-flow` with no parameters, URL is automatically populated with current store state (active filters, sort, pagination, search)
- **Bidirectional sync**: Store changes are debounced and synchronized to URL (replace history to avoid navigation clutter)
- **Navigation preserves state**: Current URL state is preserved when switching between claim details

### Type Safety
- All URL parameters are validated by Zod schema
- TypeScript types are derived from the schema for consistency
- Utility functions handle type-safe conversion between URL strings and store objects

### Performance
- 100ms debounce on URL updates to prevent excessive navigation
- Smart dependency tracking in useEffect to minimize unnecessary updates
- Clean URL parameters by removing undefined/empty values

## Usage Example

```typescript
// Example shareable URL with full state
/claim-flow?page=2&pageSize=50&search=john&sort=lastUpdated&sortOrder=desc&patientNames[]=John%20Doe&payers[]=Insurance%20Co&lastUpdatedFrom=2023-01-01&lastUpdatedTo=2023-12-31
```

This URL would restore:
- Page 2 with 50 items per page
- Search for "john"
- Sorted by last updated date (descending)
- Patient name filter containing "John Doe"
- Payer filter containing "Insurance Co"
- Last updated date range from Jan 1 - Dec 31, 2023
- Patient name, payer, and last updated filters automatically shown (since they have values)
