# Loader Components

This directory contains reusable loader components that abstract away common patterns for handling loading and error states in the application.

## Components

### `Loader` - For MobX Stores

A component for handling loading and error states from MobX `LoaderStore` instances.

**Use when:**
- Working with MobX stores that use the `LoaderStore` pattern
- Need to display loading/error states for store-based data fetching
- Want to aggregate loading states from multiple stores

**Example:**
```tsx
import { Loader } from '@/src/components/ui/Loader'

function MyComponent() {
  const { myStore } = useStores()

  return (
    <Loader stores={myStore.loader}>
      <MyContent data={myStore.data} />
    </Loader>
  )
}

// With multiple stores
<Loader stores={[store1.loader, store2.loader]}>
  <MyContent />
</Loader>
```

### `QueryLoader` - For React Query

A component for handling loading and error states from React Query (TanStack Query) result objects.

**Use when:**
- Working with `useQuery`, `useMutation`, or `useSuspenseQuery` hooks
- Need to display loading/error states for query-based data fetching
- Want to aggregate loading states from multiple queries

**Example:**
```tsx
import { QueryLoader } from '@/src/components/ui/QueryLoader'

function MyComponent() {
  const userQuery = useGetUserQuery()
  
  return (
    <QueryLoader queries={userQuery}>
      <UserProfile user={userQuery.data} />
    </QueryLoader>
  )
}

// With multiple queries
function MyComponent() {
  const userQuery = useGetUserQuery()
  const settingsQuery = useGetSettingsQuery()
  
  return (
    <QueryLoader queries={[userQuery, settingsQuery]}>
      <UserProfile 
        user={userQuery.data} 
        settings={settingsQuery.data} 
      />
    </QueryLoader>
  )
}
```

## Common Features

Both components share similar APIs and support:

### 1. Custom Loading Component

```tsx
<Loader 
  stores={store.loader}
  loadingComponent={<CustomSkeleton />}
>
  <Content />
</Loader>

<QueryLoader 
  queries={query}
  loadingComponent={<CustomSkeleton />}
>
  <Content />
</QueryLoader>
```

### 2. Custom Error Component

```tsx
<Loader 
  stores={store.loader}
  errorComponent={(error) => <CustomError error={error} />}
>
  <Content />
</Loader>

<QueryLoader 
  queries={query}
  errorComponent={(error) => <CustomError error={error} />}
>
  <Content />
</QueryLoader>
```

### 3. Custom Handler (Full Control)

For complete custom control over rendering:

```tsx
<Loader
  stores={store.loader}
  handler={({ isLoading, isError, error, children }) => {
    if (isLoading) return <LoadingSpinner />
    if (isError) return <ErrorPage error={error} />
    return children
  }}
>
  <Content />
</Loader>

<QueryLoader
  queries={query}
  handler={({ isLoading, isError, error, children }) => {
    if (isLoading) return <LoadingSpinner />
    if (isError) return <ErrorPage error={error} />
    return children
  }}
>
  <Content />
</QueryLoader>
```

### 4. Minimum Load Time

Prevents flickering for fast-loading content:

```tsx
<Loader stores={store.loader} minLoadTime={500}>
  <Content />
</Loader>

<QueryLoader queries={query} minLoadTime={500}>
  <Content />
</QueryLoader>
```

### 5. Error Boundaries (QueryLoader only)

QueryLoader can throw errors to be caught by error boundaries:

```tsx
<ErrorBoundary>
  <QueryLoader queries={query} throwErrors>
    <Content />
  </QueryLoader>
</ErrorBoundary>
```

## Migration Examples

### Before (Manual Handling)

```tsx
// MobX Store
function MyComponent() {
  const { myStore } = useStores()

  if (myStore.loader.isLoading) {
    return <Skeleton />
  }

  if (myStore.loader.isError) {
    return <ErrorMessage error={myStore.loader.error} />
  }

  return <Content data={myStore.data} />
}

// React Query
function MyComponent() {
  const query = useGetDataQuery()

  if (query.isLoading) {
    return <Skeleton />
  }

  if (query.error) {
    return <ErrorMessage error={query.error} />
  }

  return <Content data={query.data} />
}
```

### After (Using Loader Components)

```tsx
// MobX Store
function MyComponent() {
  const { myStore } = useStores()

  return (
    <Loader stores={myStore.loader}>
      <Content data={myStore.data} />
    </Loader>
  )
}

// React Query
function MyComponent() {
  const query = useGetDataQuery()

  return (
    <QueryLoader queries={query}>
      <Content data={query.data} />
    </QueryLoader>
  )
}
```

## Benefits

1. **Consistency**: Standardized loading/error handling across the application
2. **Less Boilerplate**: Reduces repetitive conditional rendering code
3. **Better UX**: Built-in minimum load time prevents flickering
4. **Flexibility**: Multiple customization options for different use cases
5. **Type Safety**: Full TypeScript support with proper typing
6. **Aggregation**: Easy handling of multiple stores/queries at once

## When NOT to Use

- Simple components where inline conditionals are clearer
- When you need very custom loading logic that doesn't fit the component API
- Components that already have complex state management
- When loading/error states are not the primary concern

## Related Files

- `/src/components/ui/Loader/Loader.tsx` - MobX Loader implementation
- `/src/components/ui/QueryLoader/QueryLoader.tsx` - React Query Loader implementation
- `/src/stores/LoaderStore.ts` - MobX LoaderStore base class
