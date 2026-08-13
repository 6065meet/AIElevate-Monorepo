# Quick Reference: URL State Changes

## What Changed

### 1. URLs Now Include Page & PageSize ✅

**Before:**
```typescript
// urlState getter (OLD)
const state: any = {}
if (this.currentPage !== 1) {
  state.page = this.currentPage  // ❌ Only if not default
}
if (this.pageSize !== DEFAULT_PAGE_SIZE) {
  state.pageSize = this.pageSize  // ❌ Only if not default
}
```

**After:**
```typescript
// urlState getter (NEW)
const state: any = {
  page: this.currentPage,      // ✅ Always included
  pageSize: this.pageSize      // ✅ Always included
}
```

### 2. Filter Visibility Doesn't Persist from URL ✅

**Before:**
```typescript
// applyUrlState (OLD)
if (urlState.visibleFiltersOverride) {
  // ...merge filters...
  this.setVisibleFilters(currentVisibleFilters)  // ❌ Saves to localStorage!
}
```

**After:**
```typescript
// applyUrlState (NEW)
if (urlState.visibleFiltersOverride) {
  // ...merge filters...
  this.$visibleFilters = currentVisibleFilters  // ✅ Transient only!
}
```

### 3. New Protected Methods for Transient Updates ✅

## Example: Complete Flow

### Scenario: Share a filtered view

**Step 1: User creates view**
```typescript
// User on page 2, pageSize 25, with filters
// Old URL: /claim-flow?patientNames[]=John
// New URL: /claim-flow?page=2&pageSize=25&patientNames[]=John
```

**Step 2: Recipient opens URL in incognito**
```typescript
// URL params parsed by Zod schema
const urlParams = {
  page: 2,           // ✅ Now included!
  pageSize: 25,      // ✅ Now included!
  patientNames: ['John']
}

// Applied transiently (no localStorage write)
claimFlowStore.applyUrlState({
  page: 2,                    // ✅ Updates currentPage
  pageSize: 25,               // ✅ Updates pageSize (transient)
  patientNames: ['John'],     // ✅ Updates filter
  visibleFiltersOverride: {   // ✅ Makes patientName filter visible
    patientName: true
  }
})
```

**Step 3: Recipient navigates away and returns**
```typescript
// Without URL params, state reverts to persisted preferences
// Page: 1 (not persisted from URL)
// PageSize: their saved preference (not 25 from URL)
// Filters: their saved visibility (patientName might be hidden)
```

**Step 4: User manually changes page size**
```typescript
// User action triggers persistent update
claimFlowStore.updatePageSize(100)  // ✅ Saves to localStorage
```

## Testing Quick Checks

### ✅ Pass: Complete URL
```bash
# Copy this URL
/claim-flow?page=2&pageSize=25&patientNames[]=John&sort=lastUpdated&sortOrder=desc

# Open in incognito
# Expected: Page 2, pageSize 25, patientName filter visible with "John", sorted by lastUpdated desc
```

### ✅ Pass: Transient Filters
```bash
# 1. Hide payer filter in UI
# 2. Open: /claim-flow?payers[]=Insurance
# Expected: Payer filter is visible
# 3. Reload without params
# Expected: Payer filter is hidden (wasn't persisted)
```

### ✅ Pass: Persistent User Actions
```bash
# 1. Open: /claim-flow?patientNames[]=John
# 2. Manually show payer filter via UI
# 3. Reload without params
# Expected:
#   - patientName filter hidden (transient)
#   - payer filter visible (persisted user action)
```

## Architecture: State Management Flow

```
┌─────────────────────────────────────────────────────────────┐
│                         URL Params                          │
│  ?page=2&pageSize=25&patientNames[]=John&sort=lastUpdated  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │  Zod Schema Parse    │
                    │  (claimFlowSearch    │
                    │   Schema)            │
                    └──────────┬───────────┘
                               │
                               ▼
                    ┌──────────────────────┐
                    │  applyUrlState()     │
                    │  (ClaimFlowStore)    │
                    └──────────┬───────────┘
                               │
                ┌──────────────┴──────────────┐
                │                             │
                ▼                             ▼
    ┌───────────────────┐         ┌──────────────────────┐
    │ Transient Updates │         │ Persistent Updates   │
    │ (No localStorage) │         │ (localStorage saves) │
    ├───────────────────┤         ├──────────────────────┤
    │ • pageSize        │         │ User toggles filter  │
    │ • sortModel       │         │ User changes pageSize│
    │ • filter values   │         │ User changes sort    │
    │ • filter visibility│        │ User changes columns │
    └───────────────────┘         └──────────────────────┘
```

## Files Modified Summary

```
Modified:
  ✓ src/components/routes/ClaimFlowRoute/schemas.ts
  ✓ src/stores/GridStore/BaseTableStore.ts
  ✓ src/stores/ClaimFlowStore.ts
  ✓ src/components/routes/ClaimFlowRoute/ClaimFlowRoute.tsx

Added:
  ✓ src/components/routes/ClaimFlowRoute/URL_STATE_IMPROVEMENTS.md
  ✓ IMPLEMENTATION_SUMMARY.md
  ✓ QUICK_REFERENCE.md (this file)

Tests:
  ✓ All 19 BaseTableStore tests passing
  ✓ Build successful
  ✓ No compilation errors
```
