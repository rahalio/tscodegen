/**
 * AUTO-GENERATED CODE — DO NOT EDIT
 *
 * Generator: Repository Generator (Modular v2) v2.0.0
 * Generated: 2025-11-26T21:36:46.965Z
 * Source: /Users/nrahal/@code_2025/utils/gencore-generic/openapi/.bundled/users.json
 * Resource: User
 */


import type {
  PaginationParams,
  ReadRepository,
} from "../../shared/repositories/_base-repository.js";

import type {
  User,
  CreateUserRequest
} from "../types.js";

/**
 * UserRepository Interface
 */
export interface UserRepository extends ReadRepository<User, string, PaginationParams> {
  /** Create User */
  create(orgId: string, data: CreateUserRequest): Promise<User>;
}
