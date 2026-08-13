/**
 * Roles Route Selectors
 */
export const RolesRouteSelectors = {
  /** Root container for the roles route */
  container: 'roles-route',

  /** Page header instructions/description text */
  pageInstructions: 'roles-route--page-instructions',

  /** Selected users count display */
  selectedUsersCount: 'roles-route--selected-users-count',

  /** Remove users button */
  removeUsersButton: 'roles-route--remove-users-button',

  /** Assign role button */
  assignRoleButton: 'roles-route--assign-role-button',

  /** Main AG Grid container for roles table */
  rolesGrid: 'roles-route--roles-grid',

  /** AG Grid column IDs for master table */
  columns: {
    /** Role name column */
    role: 'role',
    /** Role description column */
    description: 'description',
    /** Users assigned count column */
    usersAssigned: 'usersAssigned'
  },

  /** Detail grid (nested grid showing users for a role) */
  detailGrid: {
    /** Detail grid container */
    container: 'roles-route--detail-grid',

    /** Detail grid columns */
    columns: {
      /** User email column in detail grid */
      users: 'users'
    }
  },

  /** Assign Role Dialog selectors */
  assignRoleDialog: {
    /** Dialog container */
    container: 'roles-route--assign-role-dialog',

    /** Dialog title */
    title: 'roles-route--assign-role-dialog-title',

    /** Dialog description */
    description: 'roles-route--assign-role-dialog-description',

    /** Email label */
    emailLabel: 'roles-route--assign-role-dialog-email-label',

    /** User email picker (BasicPicker component) */
    emailPicker: 'roles-route--assign-role-dialog-email-picker',

    /** Role select label */
    roleLabel: 'roles-route--assign-role-dialog-role-label',

    /** Role selector */
    roleSelect: 'roles-route--assign-role-dialog-role-select',

    /** Cancel button */
    cancelButton: 'roles-route--assign-role-dialog-cancel',

    /** Assign/Add to role button */
    assignButton: 'roles-route--assign-role-dialog-assign'
  }
} as const
