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

  // Find create and update operations
  const createOp = operations.find((o) => o.verb === "Create");
  const updateOp = operations.find((o) => o.verb === "Update");

  const createType = createOp?.requestBodyType || `Create${entity}Input`;
  const updateType = updateOp?.requestBodyType || `Update${entity}Input`;
  const listParamsType = `List${pluralize(entity)}Params`;

  return {
    entity,
    createType,
    updateType,
    listParamsType,
  };
}

/**
 * Validate entity type exists in OpenAPI spec
 */
export function validateEntityType(
  spec: OpenAPISpec,
  resource: string
): boolean {
  const entity = pascalCase(resource);

  // Skip Response wrappers
  if (entity.endsWith("Response")) {
    return false;
  }

  // Skip shared types
  if (SHARED_TYPES.has(entity)) {
    return false;
  }

  // Check if schema exists
  return getSchema(spec, entity) !== null;
}
