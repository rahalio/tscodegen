/**
 * Type Extractor - extracts type information from OpenAPI operations
 */

import type { OpenAPISpec, Operation } from "../../core/context.js";
import { getSchema } from "../../utils/openapi.js";
import { pascalCase, pluralize } from "../../utils/string.js";
import type { ResourceOperation } from "./resource-extractor.js";

/**
 * Repository type information
 */
export interface RepositoryTypes {
  entity: string;
  createType: string;
  updateType: string;
  listParamsType: string;
}

/**
 * Shared types that should not be treated as domain entities
 */
const SHARED_TYPES = new Set([
  "DataEnvelope",
  "PagedDataEnvelope",
  "ErrorEnvelope",
  "Problem",
  "PageInfo",
  "ResponseMeta",
  "Timestamp",
  "NullableTimestamp",
]);

/**
 * Extract request body type from operation
 */
export function extractRequestBodyType(
  operation: Operation,
  spec: OpenAPISpec
): string | null {
  if (!operation.requestBody) return null;

  // Handle $ref at requestBody level
  if ("$ref" in operation.requestBody && operation.requestBody.$ref) {
    const match = operation.requestBody.$ref.match(
      /#\/components\/requestBodies\/(.+)/
    );
    if (match && match[1]) {
      const rbName = match[1];
      const requestBodies = spec.components?.requestBodies;
      if (!requestBodies) return null;

      const requestBody = requestBodies[rbName];
      if (requestBody && "content" in requestBody) {
        const schema = requestBody.content?.["application/json"]?.schema;
        if (schema && "$ref" in schema && schema.$ref) {
          const schemaMatch = schema.$ref.match(/#\/components\/schemas\/(.+)/);
          return schemaMatch && schemaMatch[1] ? schemaMatch[1] : null;
        }
      }
    }
    return null;
  }

  // Handle inline content
  if ("content" in operation.requestBody) {
    const schema = operation.requestBody.content?.["application/json"]?.schema;
    if (!schema) return null;

    if ("$ref" in schema && schema.$ref) {
      const match = schema.$ref.match(/#\/components\/schemas\/(.+)/);
      return match && match[1] ? match[1] : null;
    }
  }

  return null;
}

/**
 * Build repository type information
 */
export function buildRepositoryTypes(
  resource: string,
  operations: ResourceOperation[]
): RepositoryTypes {
  const entity = pascalCase(resource);

  // Find create, update, and list operations
  const createOp = operations.find((o) => o.verb === "Create");
  const updateOp = operations.find((o) => o.verb === "Update");
  const listOp = operations.find((o) => o.verb === "List");

  // Only generate Input types if operation exists AND has requestBody, otherwise use never
  // If requestBodyType is null, it means the operation has no requestBody
  const createType = createOp
    ? createOp.requestBodyType 
      ? createOp.requestBodyType 
      : `Record<string, never>` // Use empty object type when no requestBody
    : `never`;
  const updateType = updateOp
    ? updateOp.requestBodyType
      ? updateOp.requestBodyType
      : `Record<string, never>` // Use empty object type when no requestBody
    : `never`;

  // Use the actual operationId to determine params type name
  // This handles cases where operationId differs from entity name
  // (e.g., listHolderPositions returns ShareholderPosition)
  // IMPORTANT: Match types generator convention - always pluralize the resource name
  // Types generator uses: List${pluralize(resource.name)}Params
  // The types generator singularizes first (strips trailing "s" for list operations), then pluralizes
  let listParamsType = `Record<string, never>`;
  if (listOp) {
    // Extract the resource part from the operationId (e.g., "listNotificationHistory" -> "NotificationHistory")
    const match = listOp.operationId.match(/^list(.+)$/);
    if (match && match[1]) {
      let resourceFromOp = match[1];
      // Match types generator logic: for list operations, strip trailing "s" to get singular
      // e.g., "OnChainTxs" -> "OnChainTx", "NotificationHistories" -> "NotificationHistories" (no change)
      if (resourceFromOp.endsWith("s") && !resourceFromOp.endsWith("ss")) {
        resourceFromOp = resourceFromOp.slice(0, -1);
      }
      // Then pluralize to match types generator convention
      // e.g., "NotificationHistory" -> "NotificationHistories", "OnChainTx" -> "OnChainTxes"
      const pluralizedResource = pluralize(resourceFromOp);
      listParamsType = `List${pluralizedResource}Params`;
    } else {
      // Fallback to entity-based naming (already pluralized)
      listParamsType = `List${pluralize(entity)}Params`;
    }
  }

  return {
    entity,
    createType,
    updateType,
    listParamsType,
  };
}

/**
 * Validation result with reason
 */
export interface EntityValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validate entity type exists in OpenAPI spec
 */
export function validateEntityType(
  spec: OpenAPISpec,
  resource: string
): boolean {
  const result = validateEntityTypeWithReason(spec, resource);
  return result.valid;
}

/**
 * Validate entity type with detailed reason
 */
export function validateEntityTypeWithReason(
  spec: OpenAPISpec,
  resource: string
): EntityValidationResult {
  const entity = pascalCase(resource);

  // Skip Response wrappers
  if (entity.endsWith("Response")) {
    return {
      valid: false,
      reason: `Entity "${entity}" is a Response wrapper, not a domain entity`,
    };
  }

  // Skip shared types
  if (SHARED_TYPES.has(entity)) {
    return {
      valid: false,
      reason: `Entity "${entity}" is a shared infrastructure type`,
    };
  }

  // Check if schema exists
  const schema = getSchema(spec, entity);
  if (!schema) {
    return {
      valid: false,
      reason: `Entity schema "${entity}" not found in OpenAPI spec`,
    };
  }

  return { valid: true };
}
