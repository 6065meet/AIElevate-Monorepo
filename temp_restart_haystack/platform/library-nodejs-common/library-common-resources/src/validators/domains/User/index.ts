import type { InferZodSchemas } from '../../utils/zod'
import {
  UserAccountSchema,
  UserContextSchema,
  UserParamsRequestSchema,
  UserRoleEnumSchema,
  UserRoleItemSchema,
  UserSchema
} from './entities'
import {
  UserAccountsGetRequestSchema,
  UserAccountsGetResponseSchema
} from './UserAccountsGet'
import {
  InternalUserCreateRequestSchema,
  InternalUserDeleteRequestSchema,
  InternalUserLoginRequestSchema,
  InternalUserUpdateRequestSchema,
  UserCreateRequestSchema,
  UserCreateResponseSchema,
  UserSuccessResponseSchema
} from './UserCreate'
import {
  UserDeleteRequestSchema,
  UserDeleteResponseSchema,
  UsersBulkDeleteRequestSchema,
  UsersBulkDeleteResponseSchema
} from './UserDelete'
import {
  UserGetCursorParamsSchema,
  UserGetListParamsDataSchema,
  UserGetListParamsResponseSchema,
  UserGetOffsetParamsSchema,
  UserGetProfileResponseSchema,
  UserGetResponseSchema
} from './UserGet'
import {
  UserProfileGetRequestSchema,
  UserProfileGetResponseSchema
} from './UserProfileGet'
import {
  UserRolesGetRequestSchema,
  UserRolesGetResponseSchema
} from './UserRolesGet'
import {
  UserRolesPostQuerySchema,
  UserRolesPostRequestSchema,
  UserRolesPostResponseSchema
} from './UserRolesPost'
import {
  UsersBulkUpdateRequestSchema,
  UsersBulkUpdateResponseSchema,
  UserUpsertRequestSchema,
  UserUpsertResponseSchema
} from './UserUpdate'

const userDomainValidators = {
  /** User (by ListParams) */

  UserGetOffsetParamsSchema,
  UserGetCursorParamsSchema,
  UserGetListParamsDataSchema,
  UserGetListParamsResponseSchema,

  /** User */

  UserGetResponseSchema,
  UserGetProfileResponseSchema,

  UserCreateRequestSchema,
  UserCreateResponseSchema,
  UserSuccessResponseSchema,

  InternalUserCreateRequestSchema,
  InternalUserUpdateRequestSchema,
  InternalUserDeleteRequestSchema,
  InternalUserLoginRequestSchema,

  UserAccountsGetRequestSchema,
  UserAccountsGetResponseSchema,

  UserUpsertRequestSchema,
  UserUpsertResponseSchema,

  UserDeleteRequestSchema,
  UserDeleteResponseSchema,

  UsersBulkUpdateRequestSchema,
  UsersBulkUpdateResponseSchema,

  UsersBulkDeleteRequestSchema,
  UsersBulkDeleteResponseSchema,

  /** User profiles */

  UserProfileGetRequestSchema,
  UserProfileGetResponseSchema,

  /** User roles */

  UserRolesPostQuerySchema,
  UserRolesPostRequestSchema,
  UserRolesPostResponseSchema,

  UserRolesGetRequestSchema,
  UserRolesGetResponseSchema,

  /** Entities */

  UserContextSchema,
  UserSchema,
  UserAccountSchema,
  UserRoleEnumSchema,
  UserRoleItemSchema,
  UserParamsRequestSchema
}

export namespace UserDomain {
  export const validators = userDomainValidators

  type Validators = InferZodSchemas<typeof userDomainValidators>

  /** User (by ListParams) */

  export type UserGetOffsetParams = Validators['UserGetOffsetParamsSchema']
  export type UserGetCursorParams = Validators['UserGetCursorParamsSchema']
  export type UserGetListParamsData = Validators['UserGetListParamsDataSchema']
  export type UserGetListParamsResponse =
    Validators['UserGetListParamsResponseSchema']

  /** Legacy user schemas */

  export type UserGetResponse = Validators['UserGetResponseSchema']
  export type UserGetProfileResponse =
    Validators['UserGetProfileResponseSchema']

  export type UserCreateRequest = Validators['UserCreateRequestSchema']
  export type UserCreateResponse = Validators['UserCreateResponseSchema']
  export type UserSuccessResponse = Validators['UserSuccessResponseSchema']

  export type InternalUserCreateRequest =
    Validators['InternalUserCreateRequestSchema']
  export type InternalUserUpdateRequest =
    Validators['InternalUserUpdateRequestSchema']
  export type InternalUserDeleteRequest =
    Validators['InternalUserDeleteRequestSchema']
  export type InternalUserLoginRequest =
    Validators['InternalUserLoginRequestSchema']

  export type UserAccountsGetRequestSchema =
    Validators['UserAccountsGetRequestSchema']
  export type UserAccountsGetResponse =
    Validators['UserAccountsGetResponseSchema']

  export type UserUpsertRequest = Validators['UserUpsertRequestSchema']
  export type UserUpsertResponse = Validators['UserUpsertResponseSchema']

  export type UserDeleteRequest = Validators['UserDeleteRequestSchema']
  export type UserDeleteResponse = Validators['UserDeleteResponseSchema']

  export type UsersBulkUpdateRequest =
    Validators['UsersBulkUpdateRequestSchema']
  export type UsersBulkUpdateResponse =
    Validators['UsersBulkUpdateResponseSchema']

  export type UsersBulkDeleteRequest =
    Validators['UsersBulkDeleteRequestSchema']
  export type UsersBulkDeleteResponse =
    Validators['UsersBulkDeleteResponseSchema']

  export type UserProfileGetRequest = Validators['UserProfileGetRequestSchema']
  export type UserProfileGetResponse =
    Validators['UserProfileGetResponseSchema']

  export type UserRolesPostRequest = Validators['UserRolesPostRequestSchema']
  export type UserRolesPostResponse = Validators['UserRolesPostResponseSchema']

  export type UserRolesGetRequest = Validators['UserRolesGetRequestSchema']
  export type UserRolesGetResponse = Validators['UserRolesGetResponseSchema']

  export type UserContext = Validators['UserContextSchema']
  export type UserAccount = Validators['UserAccountSchema']
  export type UserRoleEnum = Validators['UserRoleEnumSchema']
  export type UserRoleItem = Validators['UserRoleItemSchema']
  export type UserParamsRequest = Validators['UserParamsRequestSchema']
}
