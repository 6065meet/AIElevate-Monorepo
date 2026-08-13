# BasicPicker Dynamic Options Enhancement

The BasicPicker component has been enhanced to support dynamic options fetching through callback functions, enabling use cases like network-based autocomplete and search functionality.

## New Features

### 1. Dynamic Options Callback

The `options` prop now accepts either a static array or a callback function:

```typescript
// Static options (existing functionality)
<BasicPicker<User>
  options={users}
  optionKey="id"
  optionLabel="name"
  // ... other props
/>

// Dynamic options with callback
<BasicPicker<User>
  options={(searchTerm: string) => fetchUsersFromAPI(searchTerm)}
  optionKey="id"
  optionLabel="name"
  // ... other props
/>
```

### 2. Loading State Management

```typescript
// Option 1: Internal loading management (component handles it automatically)
<BasicPicker<User>
  options={fetchUsers}
  optionKey="id"
  optionLabel="name"
  // No loading props needed - component manages loading internally
/>

// Option 2: External loading management (you control loading state)
const [isLoading, setIsLoading] = useState(false)

const searchUsers = async (searchTerm: string): Promise<User[]> => {
  setIsLoading(true)
  try {
    const response = await fetch(`/api/users?search=${searchTerm}`)
    return response.json()
  } finally {
    setIsLoading(false)
  }
}

<BasicPicker<User>
  options={searchUsers}
  isLoading={isLoading}
  // ... other props
/>
```

### 3. Debounced Search

```typescript
<BasicPicker<User>
  options={fetchUsers}
  debounceDelay={300} // Default: 300ms
  // ... other props
/>
```

## New Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `options` | `T[] \| ((searchTerm: string) => T[] \| Promise<T[]>)` | `[]` | Array of options OR callback function to fetch options dynamically |
| `debounceDelay` | `number` | `300` | Debounce delay in milliseconds for dynamic options callback |
| `isLoading` | `boolean` | `undefined` | External loading state indicator. When provided, loading is managed externally |

## Usage Examples

### Basic Dynamic Search

```typescript
import { BasicPicker } from './BasicPicker'

interface User {
  id: string
  name: string
  email: string
}

const MyComponent = () => {
  const [selectedUsers, setSelectedUsers] = useState<User[]>([])

  const searchUsers = async (searchTerm: string): Promise<User[]> => {
    const response = await fetch(`/api/users?search=${encodeURIComponent(searchTerm)}`)
    return response.json()
  }

  return (
    <BasicPicker<User>
      options={searchUsers}
      optionKey="id"
      optionLabel="name"
      placeholder="Search users..."
      onChange={setSelectedUsers}
      debounceDelay={300}
    />
  )
}
```

### With External Loading State

```typescript
const MyComponent = () => {
  const [selectedUsers, setSelectedUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(false)

  // Simple approach: Use external loading for global loading indicators
  const searchUsers = useCallback(async (searchTerm: string): Promise<User[]> => {
    // The options callback should focus only on fetching data
    const response = await fetch(`/api/users?search=${searchTerm}`)
    return response.json()
  }, [])

  // You can trigger loading state changes based on external factors
  const handleGlobalLoadingChange = (loading: boolean) => {
    setIsLoading(loading)
  }

  return (
    <div>
      <BasicPicker<User>
        options={searchUsers}
        optionKey="id"
        optionLabel="name"
        placeholder="Search users..."
        onChange={setSelectedUsers}
        isLoading={isLoading}  // Control loading externally
        debounceDelay={500}
      />
      
      <button onClick={() => handleGlobalLoadingChange(!isLoading)}>
        {isLoading ? 'Stop Loading' : 'Show Loading'}
      </button>
      
      {isLoading && <div>Custom loading indicator...</div>}
    </div>
  )
}
```

**Note:** External loading management is most useful when you need to coordinate loading states across multiple components or integrate with global loading indicators. For most use cases, internal loading management (no `isLoading` prop) is recommended.

### Synchronous Callback

```typescript
const filterUsersLocally = (searchTerm: string): User[] => {
  return allUsers.filter(user => 
    user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email.toLowerCase().includes(searchTerm.toLowerCase())
  )
}

<BasicPicker<User>
  options={filterUsersLocally}
  optionKey="id"
  optionLabel="name"
  // ... other props
/>
```

## Implementation Details

### How It Works

1. **Static Options**: When `options` is an array, the component works exactly as before with client-side filtering.

2. **Dynamic Options**: When `options` is a function:
   - The function is called whenever the search term changes (debounced)
   - Loading state is managed automatically or externally via props
   - Results replace the current options list
   - Selection tracking uses a combined options pool to maintain selections across searches

### Debouncing

Dynamic option fetching is automatically debounced to prevent excessive API calls. The default delay is 300ms but can be customized via the `debounceDelay` prop.

### Loading States

- **Internal Loading Management**: When `isLoading` prop is not provided, the component automatically shows a loading indicator while fetching dynamic options
- **External Loading Management**: When `isLoading` prop is provided, you control the loading state manually in your callback function
- Loading indicator appears in the dropdown while fetching options

### Selection Tracking

When using dynamic options, the component maintains an internal pool of all options that have been loaded to ensure selected items remain accessible even when they're not in the current search results.

### Error Handling

If the dynamic options callback throws an error, it's logged to the console and an empty options array is used. You should handle errors within your callback function for better user experience.

## Migration Guide

### From Static to Dynamic Options

**Before:**
```typescript
<BasicPicker
  options={users}
  // ... other props
/>
```

**After:**
```typescript
<BasicPicker
  options={(searchTerm) => searchUsers(searchTerm)}
  // ... other props
/>
```

### Backward Compatibility

All existing functionality remains unchanged. Static options arrays continue to work exactly as before.

## TypeScript Support

The component maintains full TypeScript support with proper generic typing:

```typescript
// The callback function is properly typed
const fetchUsers = async (searchTerm: string): Promise<User[]> => {
  // Implementation
}

// Generic type is inferred from the callback return type
<BasicPicker<User>
  options={fetchUsers}
  optionKey="id" // Typed as keyof User & string
  optionLabel="name" // Typed as keyof User & string
/>
```

## Performance Considerations

- Use appropriate debounce delays to balance responsiveness and API load
- Consider implementing caching in your callback function for frequently searched terms
- The component automatically prevents duplicate API calls for the same search term within the debounce window
- Large option sets are handled efficiently through virtualization in the underlying GridList component
