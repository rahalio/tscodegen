/**
 * Users Domain Types
 *
 * Auto-generated from OpenAPI spec
 * Generator: types-generator v2.0.0
 * Generated: 2025-11-26T21:36:46.961Z
 *
 * This file re-exports types from generated OpenAPI types and adds
 * convenient type aliases for handlers (response types, etc.)
 *
 * ⚠️ DO NOT EDIT MANUALLY - this file is auto-generated
 */

import type { components, operations } from "../shared/types/generated-types/users.types";

// ============================================================================
// Re-export all generated types
// ============================================================================

export type { components, operations };

// ============================================================================
// Convenient Type Aliases for Schemas
// ============================================================================

export type User = components["schemas"]["User"];
export type CreateUserRequest = components["schemas"]["CreateUserRequest"];

// ============================================================================
// Operation Input Types (Request Bodies)
// ============================================================================
// These types represent the input data for create/update operations

export type CreateUserInput = NonNullable<operations["createUser"]["requestBody"]>["content"]["application/json"];

// ============================================================================
// Operation Parameter Types (Query Parameters)
// ============================================================================
// These types represent query parameters for list/search operations


// ============================================================================
// Operation Response Types
// ============================================================================
// These types are used by handlers for type-safe response envelopes

export type CreateUserResponse = operations["createUser"]["responses"]["201"]["content"]["application/json"];
export type GetUsersResponse = operations["getUsers"]["responses"]["200"]["content"]["application/json"];
export type GetUserByIdResponse = operations["getUserById"]["responses"]["200"]["content"]["application/json"];
