/**
 * Schema Validator - validates if OpenAPI schemas are object types
 */

/**
 * OpenAPI schema definition
 */
export interface SchemaDefinition {
  type?: string;
  enum?: unknown[];
  properties?: Record<string, unknown>;
  allOf?: unknown[];
  oneOf?: unknown[];
  anyOf?: unknown[];
}

/**
 * OpenAPI spec structure
 */
export interface OpenAPISpec {
  components?: {
    schemas?: Record<string, SchemaDefinition>;
  };
}

/**
 * Check if a schema is an object type (not a primitive or enum)
 */
export function isObjectType(schemaName: string, spec: OpenAPISpec): boolean {
  const schema = spec.components?.schemas?.[schemaName];
  if (!schema) return false;

  // If it's NOT an object type, skip it
  if (schema.type && schema.type !== "object") {
    return false;
  }

  // If it's an enum without properties, skip it
  if (schema.enum && !schema.properties) {
    return false;
  }

  // Must be an object with properties (or allOf, oneOf, etc.)
  if (schema.properties || schema.allOf || schema.oneOf || schema.anyOf) {
    return true;
  }

  return false;
}
