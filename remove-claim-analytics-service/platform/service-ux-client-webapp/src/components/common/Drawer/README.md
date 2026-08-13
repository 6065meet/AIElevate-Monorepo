# Drawer Component

A unified, reusable drawer/pane component built on top of the Dialog design system component. Supports both route-based drawers and state-based panes.

## Features

- **Route-based Drawers**: Navigate to routes and render them via `<Outlet />`
- **State-based Panes**: Render custom content via `children` prop
- **Automatic Navigation**: Drawers with `closeRoute` automatically navigate when closed
- **Flexible Positioning**: Left or right side placement
- **Percentage-based Widths**: Responsive sizing based on viewport width
- **Keyboard Navigation**: ESC key to close (via Dialog component)
- **Body Scroll Lock**: Prevents background scrolling when open
- **Slide Animations**: Smooth enter/exit transitions
- **Transparent Overlay**: No backdrop shadow to maintain focus on parent content

## Usage

### Setting up DrawerStore

```typescript
import { DrawerStore } from '@/src/stores/DrawerStore'

// For route-based drawer
const drawerStore = new DrawerStore(rootStore, {
  type: 'drawer',
  defaultPosition: 'right',
  defaultWidth: 'md', // 60% width
  closeRoute: DASHBOARD_ROUTE // Route to navigate to when drawer is closed
})

// For state-based pane (no closeRoute needed)
const paneStore = new DrawerStore(rootStore, {
  type: 'pane',
  defaultPosition: 'right',
  defaultWidth: 'md' // 40% width
})
```

### Using the Drawer Component

#### Route-based Drawer Example

```tsx
import Drawer from '@/src/components/common/Drawer'

function MyComponent(props: MyComponentProps) {
  const { rootStore } = useStores()
  // Use the global drawer store from RootStore
  const drawerStore = rootStore.stores.drawerStore

  // Or create a component-specific drawer store
  // const drawerStore = useMemo(
  //   () => new DrawerStore(rootStore, { type: 'drawer', defaultWidth: 'md' }),
  //   [rootStore]
  // )

  // Open drawer with a route
  const handleOpenDrawer = () => {
    // Navigation handled by parent component
    // DrawerStore just manages open/closed state
    navigate({ to: '/claims/123/edit' })
    drawerStore.open()
  }

  return (
    <>
      <button onClick={handleOpenDrawer}>Open Drawer</button>

      <Drawer
        drawerStore={drawerStore}
        title="Edit Claim"
        showHeader={true}
      />
    </>
  )
}
```

#### State-based Pane Example

```tsx
import Drawer from '@/src/components/common/Drawer'

function MyComponent(props: MyComponentProps) {
  const { rootStore } = useStores()

  // Create a component-specific pane store
  const [paneStore] = useState(
    () => new DrawerStore(rootStore, { type: 'pane', defaultWidth: 'md' })
  )

  const handleOpenPane = () => {
    paneStore.setData({ id: '123' }).open()
  }

  return (
    <>
      <button onClick={handleOpenPane}>Open Pane</button>

      <Drawer
        drawerStore={paneStore}
        title="Quick View"
        showHeader={true}
        footer={
          <>
            <Button variant="outline" onPress={() => paneStore.close()}>
              Cancel
            </Button>
            <Button variant="primary" onPress={handleSave}>
              Save
            </Button>
          </>
        }
      >
        <div>
          <h3>Custom Content</h3>
          <p>This is rendered directly as children</p>
        </div>
      </Drawer>
    </>
  )
}
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `drawerStore` | `DrawerStore` | required | Store instance managing drawer state |
| `children` | `React.ReactNode` | `undefined` | Content for pane type (ignored for drawer type) |
| `title` | `string` | `'Drawer'` | Header title text |
| `showHeader` | `boolean` | `false` | Whether to show header with title and close button |
| `footer` | `React.ReactNode` | `undefined` | Footer content (typically action buttons) |
| `emptyStateMessage` | `string` | `'No content'` | Message shown when no content is available |

## DrawerStore API

### Width Options

Drawers and panes use different width scales:

**Drawer Widths** (for route-based content):
- `sm`: 50% of viewport width
- `md`: 60% of viewport width
- `lg`: 70% of viewport width
- `xl`: 80% of viewport width (default)

**Pane Widths** (for state-based content):
- `xs`: 20% of viewport width
- `sm`: 30% of viewport width
- `md`: 40% of viewport width
- `lg`: 50% of viewport width (default)

### Properties

- `type`: `'drawer' | 'pane'` - Type of drawer
- `isOpen`: `boolean` - Whether drawer is open
- `position`: `'left' | 'right'` - Side placement
- `width`: `DrawerWidth` - Size variant
- `data`: `TData | null` - Associated data

### Methods

- `open()`: Opens the drawer/pane
- `close()`: Closes the drawer/pane, clears data, and navigates to closeRoute (if configured)
- `closeWithoutNavigation()`: Closes the drawer/pane and clears data without navigating (useful when route effect handles navigation)
- `toggle()`: Toggles open/closed state
- `setData(data)`: Sets drawer data without opening
- `setWidth(width)`: Changes drawer width
- `setPosition(position)`: Changes drawer position

## Differences: Drawer vs Pane

| Feature | Drawer | Pane |
|---------|--------|------|
| Content Source | Route (via `<Outlet />`) | Children prop |
| Persistence | Survives page reload | Lost on reload |
| Default Width | `xl` (80%) | `lg` (50%) |
| Width Options | sm, md, lg, xl | xs, sm, md, lg |
| Use Case | Full feature pages | Quick views, forms |

## Technical Details

### Implementation
- Built on top of the `Dialog` component from `@/service-design-system`
- Uses `modal={true}` to enable slide-in/slide-out animations
- Overlay set to `bg-transparent` to prevent backdrop shadow
- `!max-w-none` class removes Dialog's default max-width constraint
- Inline styles set percentage-based width for responsive sizing

### Body Scroll Lock
When the drawer is open, `document.body.style.overflow = 'hidden'` prevents background scrolling. This is automatically cleaned up when the drawer closes or the component unmounts.

## Best Practices

1. **Use Drawers for**: Complex workflows, multi-step forms, full feature pages (larger widths available)
2. **Use Panes for**: Quick views, simple forms, previews (smaller widths available)
3. **Always wrap handlers** with MobX `action()` for transactivity
4. **Provide meaningful titles** when `showHeader={true}`
5. **Include footer actions** for interactive content
6. **Store reference in page-level stores** for proper cleanup
7. **Choose appropriate width**: Consider content needs when selecting drawer/pane size

## Debug Drawer Example

The dashboard route includes debug drawer and pane examples that demonstrate the functionality:

```tsx
// Enable debug mode
localStorage.setItem('debug', 'true')

// Press Ctrl+Shift+D (or Cmd+Shift+D on Mac) to toggle the Drawer (60% width, route-based)
// Press Ctrl+Shift+F (or Cmd+Shift+F on Mac) to toggle the Pane (40% width, content-based)
// Both can be open simultaneously to compare widths and behaviors
```

**Drawer vs Pane Demo:**
- **Drawer** (Ctrl+Shift+D): Renders the `/dashboard/drawer-test` route, persists on reload
- **Pane** (Ctrl+Shift+F): Renders custom content, lost on reload

## Examples

See the implementation in:
- `src/components/routes/Dev/` (development examples)
- Tests: `src/components/common/Drawer/__tests__/`
