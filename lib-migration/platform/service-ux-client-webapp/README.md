# Revenue Recovery: Client-facing web app

A React app with Tanstack React Query, Tanstack Router, Mobx, & much more.
The purpose of this app to to serve as the main front-end for the end user for the project.

**Note:** This app started off using [vite-react-mobx-template](https://github.com/cr0cK/vite-react-mobx-template)

---

## Features

- **Vite**: Fast development and build tooling.
- **Vitest**: Unit testing framework much like Jest that integrates well with Vite
- **MobX**: Reactive state management.
- **React Query**: Optimized data fetching and caching.
- **TanStack Router**: Flexible routing system with powerful features.
- **fp-ts**: Functional programming utilities.
- **zod**: Type-safe schema validation.
- **Biome**: Unified linter and formatter.
- **react-i18next**: Internationalization support
- **luxon**: Internationalization of dates
- **TailwindCSS**: A css framework that provides a lot of utility classes, compiled at runtime
- **Docker**: For portable, consistent, and scalable deployment of package across different environments
- **Ailevate Design System**: See [Design System](https://ailevate.atlassian.net/wiki/spaces/eng/pages/90046507/Design+System)

---

## Documentation

- **Asset Preloading**: See [Asset Preloading Implementation](docs/ASSET_PRELOADING.md) for details on how critical assets are preloaded to handle network failures gracefully.
- **Permissions System**: See [Permissions Documentation](docs/PERMISSIONS.md) for details on the permissions system, including UserStore-based permissions and naming conventions for automatic route-to-ability mapping.
- **Column State Management**: See below for details on the enhanced grid column state management system.

---

## Column State Management

The application includes a sophisticated column state management system that automatically persists user preferences for grid column visibility, ordering, and sorting across browser sessions.

### BaseTableStore

The `BaseTableStore` provides a centralized solution for managing grid column state with localStorage persistence. It handles:

- **Column Visibility**: Track which columns are shown/hidden
- **Column Ordering**: Maintain user-defined column order
- **Sort State**: Persist sort field and direction
- **localStorage Integration**: Automatic persistence and restoration

#### Key Features

1. **Automatic State Application**: When you call `setColDefs()`, the store automatically applies:
   - Persisted column order (or default order for new users)
   - Persisted sort state to the appropriate column definitions
   - This eliminates the need for separate `useEffect` hooks to restore state

2. **TypeScript Integration**: Full type safety with proper typing for all operations

3. **Centralized Configuration**: Each store is configured with master column definitions that specify:
   - Default visibility settings
   - Default ordering
   - Which columns can be hidden
   - Storage keys for localStorage

#### Implementation Pattern

Both `ClaimFlowStore` and `AccountsStore` extend `BaseTableStore` with their specific configurations:

```typescript
// In the route component
useEffect(() => {
  const initialColDefs: ColDef<EntityType>[] = [
    // ... column definitions
  ]

  // This single call now handles:
  // 1. Setting the column definitions
  // 2. Applying persisted column order
  // 3. Applying persisted sort state to column definitions
  store.setColDefs(initialColDefs)
}, [t, store])

// Use the store's column definitions (which include applied state)
const colDefs = store.colDefs
```

#### Store Methods

- `setColDefs(colDefs)`: Set column definitions and automatically apply persisted state
- `updateColumnOrder(order)`: Update column ordering and persist to localStorage
- `toggleColumnVisibility(column, visible)`: Show/hide columns and persist
- `updateSortModel(field, direction)`: Update sort state and persist
- `clearSortModel()`: Clear sort state and persist
- `resetToDefaultColumns()`: Reset all settings to defaults

#### Automatic Sort State Application

The enhanced `setColDefs()` method automatically applies sort state to column definitions:

```typescript
// If persisted sort state exists for 'patientName' field with 'asc' direction:
const sortedColumn = colDefs.find(col => col.field === 'patientName')
// sortedColumn.sort will be set to 'asc'
// sortedColumn.sortIndex will be set to 0
```

This means grids will automatically display with the correct sort indicators and state without requiring additional `onGridReady` callbacks or `useEffect` hooks for sort restoration.

### Usage in Routes

#### ClaimFlowRoute

```typescript
// Column definitions with sort persistence
const colDefs = claimFlowStore.colDefs // Already includes applied sort state

<FancyDataTable
  columnDefs={colDefs}
  onSortChanged={handleSortChanged} // Still needed to capture new sort changes
  // No longer need onGridReady for sort restoration
/>
```

#### AccountsRoute

```typescript
// Column definitions with automatic state application
const colDefs = accountsStore.colDefs // Already includes applied column order and any sort state

<FancyDataTable
  columnDefs={colDefs}
  // Client-side grid handles sorting automatically
/>
```

### localStorage Keys

- ClaimFlowStore: `claimFlow_columnState`
- AccountsStore: `accounts_columnState`

### State Structure

```typescript
interface ColumnState {
  columnVisibility: Record<string, boolean>
  allColumnOrder: string[]
  sortModel?: {
    field: string
    direction: 'asc' | 'desc'
  }
}
```

---

## Prerequisites

1. This project makes use of `@ailevate/design-system`, a package in the Ailevate private npm repository. To be able to install npm packages, you will need to configure a personal authorization token for this private repository: [NPM Registry Authentication](https://ailevate.atlassian.net/wiki/spaces/eng/pages/103645191/NPM+Registry+Authentication)
2. [git](https://git-scm.com/) is required to clone the repository
3. [Node.js](https://nodejs.org/) is required to install npm packages
4. [Docker](https://www.docker.com/) is required to run the docker scripts.
5. [pre-commit](https://pre-commit.com/) is required to run the 'dev:install' script that ensures the 'precommit' script will run whenever you try to commit changes to git

## Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/Ailevate-LLC/platform.git
   cd platform/service-ux-client-webapp
   ```

2. Install dependencies:
   ```bash
   npm ci
   ```

---

## Scripts

- `dev:install` : Installs the pre-commit
- `start:dev`: Start the development server. Aliased as `dev`
- `start:prod`: Serve the production build using http-server on http://localhost:5000. Aliased as `prod`
- `start:fake`: Start in fake mode, used to tell when the data is mocked. Aliased as `fake`
**Note:** Be sure that you are running the api-webapp locally with an .env file that has MOCK_DATA=TRUE to use the mock data.
- `build`: Build the application for production.
- `preview`: Locally preview a production build created with the build command
- `check:code`: Type-check the project.
- `format:code`: Format the codebase using Biome.
- `lint:code`: Lint and fix issues in the codebase.
- `precommit`: Runs type-checking, formatting, and linting before commits.
- `test`: Runs all the unit tests and watches for changes to re-execute them. **Note:** `npm t` is an alias for `npm run test`
- `test:coverage`: Runs all the unit tests and reports coverage information. Aliased as `coverage`. **Note:** Coverage can be viewed using `open coverage/index.html`
- `test:ui`: Runs the tests and displays the results in a fancy browser UI
- `docker`: Rebuilds the docker image and container (image is **acrplatformagent.azurecr.io/service-ux-client-webapp** and container is **service-ux-client-webapp**), opening the result. This will take some time, as it has to create the image and install all the dependencies. **Note:** This command does not push the image to the repository - see `docker:tag` and `docker:push` below for those.
- `docker:stopContainer`: Stops the docker container if it exists
- `docker:removeContainer`: Removes the docker container if it exists
- `docker:build`: Builds the docker image
- `docker:run`: Stops the container and runs the docker image. Once this is done you should be able to view the app running in the docker container in a browser at [http://localhost/](http://localhost/)
- `docker:logs`: View the logs of the docker container (call if container is running)
- `docker:tag`: Tags the dev docker image as `latest`
- `docker:push`: pushes the `latest` docker image to azure repository acrplatformagent.azurecr.io. Should be called after running `docker:tag`. **Important:** Requires you to be logged into azure (command: `az login` ) with the proper subscription (check with the team for this), with the Azure Container Registry set via: `az acr login --name acrplatformagent`. You will may also need proper permissions set for this action on your azure account.

---

## Development Workflow

1. Go to the main branch if you're not already there `git checkout main`
2. Ensure you have the latest by doing a pull: `git pull`
3. Make sure you do not have any local changes by checkings status: `git status`
4. Create a new branch for your ticket using `git checkout -b AI-XXX-my-feature-branch`
5. Start the development server: `npm run dev`.
6. Make your changes to the code and test it in the browser. Vite should automatically refresh the page whenever you save changes to any file.
7. Ensure code quality with `npm run precommit`. This uses biome --fix, so if there are changes, be sure to retest the application before proceeding.
8. Build the application for production: `npm run build`.
9. Preview production build: `npm run preview`
10. Once you're done making edits, add all your changes: `git add -A`
11. Do a git status to ensure all your changes are in, and none that you do not want have been added: `git status`
12. Commit your changes: `git commit -m "Your Message"`
13. Push your committed changes to the server: `git push`.
14. Once all commits look good, go to github and create a Pull Request (PR) to merge this feature branch into the main branch

---

## Folder Structure

```plaintext
src/
├── assets/       # Static assets (images, fonts, etc.)
├── components/   # Reusable and page-specific components
├── contextes/    # React Contexts for shared state
├── hooks/        # Custom React hooks
├── init/         # Application initialization logic
├── libs/         # Shared libraries and utilities
├── schemas/      # zod schemas for validation
├── stores/       # MobX stores for state management
├── main.tsx      # Application entry point
└── vite-env.d.ts # Vite environment type declarations
```

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
