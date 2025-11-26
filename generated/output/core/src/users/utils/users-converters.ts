/**
 * Users Domain Converters
 *
 * Thin wrappers around centralized converters (packages/core/src/shared/helpers/core-converters.ts)
 * Converts between domain types (with Date objects) and API types (with ISO strings)
 *
 * Naming convention: {entity}ToApi (camelCase)
 */

import { ConverterPresets } from "../../shared/helpers/core-converters";
import type {
  User,
} from "../types";

/**
 * Convert User domain entity to API response
 * Uses structural typing to accept repository output (may include extra fields from Zod passthrough)
 */
export function userToApi(user: User): User {
  return ConverterPresets.standardApiResponse(user) as User;
}
