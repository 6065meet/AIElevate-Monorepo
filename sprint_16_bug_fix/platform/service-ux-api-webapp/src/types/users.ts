export type Users = {
  [key: string]: string | number | boolean | null
}

export type UserPreferences = {
  [key: string]: string | number | boolean | null
}

export interface UserManagement {
  id: string
  name: string
}

export interface UserManagementResponse {
  UserManagement: UserManagement[]
}

export interface UserManagementRequest {
  // Future query params can be added here
}

export interface AuthenticatedUser {
  name: string
  email: string
  sub: string
}
export interface UserProfileResponse {
  user: AuthenticatedUser
}

export interface UsersByRoleResponse {
  users: string[]
  bookmark?: string
}

export interface Account {
  email: string
  roles: string[]
  active: boolean
  authTypes?: string[]
  lastSignIn?: string
}

export interface AccountsResponse {
  accounts: Account[]
}
