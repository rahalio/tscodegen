/**
 * OpenAPI specification parsing and introspection utilities
 */

import type {
  OpenAPISpec,
  Operation,
  Schema,
  PathItem,
} from "../core/context.js";
import { SpecParseError } from "../core/errors.js";
import { readJsonFile } from "./file.js";

/**
 * Load and parse OpenAPI spec from file
 */
export async function loadSpec(specPath: string): Promise<OpenAPISpec> {
  try {
    const spec = await readJsonFile<OpenAPISpec>(specPath);

    // Validate basic structure
    if (!spec.openapi || !spec.paths) {
      throw new SpecParseError(
        "Invalid OpenAPI spec: missing required fields",
        specPath
      );
    }

    return spec;
  } catch (error) {
    throw new SpecParseError(
      `Failed to load OpenAPI spec from ${specPath}`,
      specPath,
      error instanceof Error ? error : undefined
    );
  }
}

/**
 * Extract all operations from spec
 */
export function extractOperations(spec: OpenAPISpec): Array<{
  path: string;
  method: string;
  operation: Operation;
}> {
  const operations: Array<{
    path: string;
    method: string;
    operation: Operation;
  }> = [];

  for (const [path, pathItem] of Object.entries(spec.paths)) {
    const methods = ["get", "post", "put", "patch", "delete"] as const;

    for (const method of methods) {
      const operation = pathItem[method];
      if (operation) {
        operations.push({ path, method, operation });
      }
    }
  }

  return operations;
}

/**
 * Get operation by operationId
 */
export function getOperationById(
  spec: OpenAPISpec,
  operationId: string
): { path: string; method: string; operation: Operation } | null {
  const operations = extractOperations(spec);
  return (
    operations.find((op) => op.operation.operationId === operationId) ?? null
  );
}

/**
 * Resolve $ref to actual schema
 */
export function resolveRef(spec: OpenAPISpec, ref: string): Schema | null {
  // $ref format: #/components/schemas/SchemaName
  const match = ref.match(/^#\/components\/schemas\/(.+)$/);
  if (!match || !match[1]) return null;

  const schemaName = match[1];
  const schemas = spec.components?.schemas;
  if (!schemas) return null;

  return schemas[schemaName] ?? null;
}

/**
 * Get schema by name
 */
export function getSchema(spec: OpenAPISpec, name: string): Schema | null {
  const schemas = spec.components?.schemas;
  if (!schemas) return null;

  return schemas[name] ?? null;
}

/**
 * Get all schema names from spec
 */
export function getSchemaNames(spec: OpenAPISpec): string[] {
  return Object.keys(spec.components?.schemas ?? {});
}

/**
 * Check if schema is an object type
 */
export function isObjectSchema(schema: Schema): boolean {
  if (schema.type === "object") return true;
  if (schema.allOf || schema.oneOf || schema.anyOf) return true;
  if (schema.properties) return true;
  return false;
}

/**
 * Check if schema is an enum
 */
export function isEnumSchema(schema: Schema): boolean {
  return schema.enum !== undefined && schema.enum.length > 0;
}

/**
 * Extract response schema from operation
 */
export function extractResponseSchema(
  spec: OpenAPISpec,
  operation: Operation,
  statusCode = "200"
): Schema | null {
  const response = operation.responses?.[statusCode];
  if (!response) return null;

  // Handle $ref
  if ("$ref" in response && response.$ref) {
    const resolved = resolveRef(spec, response.$ref);
    if (resolved) return resolved;
  }

  // Get schema from first content type
  const content = response.content;
  if (!content) return null;

  const firstContentType = Object.keys(content)[0];
  if (!firstContentType) return null;

  const mediaType = content[firstContentType];
  if (!mediaType?.schema) return null;

  // Handle schema $ref
  if ("$ref" in mediaType.schema && mediaType.schema.$ref) {
    return resolveRef(spec, mediaType.schema.$ref);
  }

  return mediaType.schema;
}

/**
 * Extract request body schema from operation
 */
export function extractRequestSchema(
  spec: OpenAPISpec,
  operation: Operation
): Schema | null {
  const requestBody = operation.requestBody;
  if (!requestBody) return null;

  // Handle $ref
  if ("$ref" in requestBody && requestBody.$ref) {
    const ref = requestBody.$ref;
    const match = ref.match(/^#\/components\/requestBodies\/(.+)$/);
    if (!match || !match[1]) return null;

    const reqBodyName = match[1];
    const requestBodies = spec.components?.requestBodies;
    if (!requestBodies) return null;

    const resolvedReqBody = requestBodies[reqBodyName];
    if (!resolvedReqBody) return null;

    return extractRequestSchema(spec, {
      ...operation,
      requestBody: resolvedReqBody,
    });
  }

  // Get schema from first content type
  const content = requestBody.content;
  if (!content) return null;

  const firstContentType = Object.keys(content)[0];
  if (!firstContentType) return null;

  const mediaType = content[firstContentType];
  if (!mediaType?.schema) return null;

  // Handle schema $ref
  if ("$ref" in mediaType.schema && mediaType.schema.$ref) {
    return resolveRef(spec, mediaType.schema.$ref);
  }

  return mediaType.schema;
}

/**
 * Extract path parameters from operation
 */
export function extractPathParameters(
  _spec: OpenAPISpec,
  operation: Operation,
  pathItem: PathItem
): string[] {
  const params: string[] = [];

  // Get from path item level
  if (pathItem.parameters) {
    params.push(
      ...pathItem.parameters
        .filter((p) => !("$ref" in p) && p.in === "path")
        .map((p) => ("name" in p ? p.name : ""))
        .filter(Boolean)
    );
  }

  // Get from operation level
  if (operation.parameters) {
    params.push(
      ...operation.parameters
        .filter((p) => !("$ref" in p) && p.in === "path")
        .map((p) => ("name" in p ? p.name : ""))
        .filter(Boolean)
    );
  }

  return [...new Set(params)]; // Deduplicate
}

/**
 * Check if operation has org scope (has orgId path parameter)
 */
export function isOrgScoped(
  spec: OpenAPISpec,
  operation: Operation,
  pathItem: PathItem
): boolean {
  const pathParams = extractPathParameters(spec, operation, pathItem);
  return pathParams.includes("orgId");
}

/**
 * Extract resource name from path
 * /orgs/{orgId}/markets → markets
 * /orgs/{orgId}/orders/{orderId} → orders
 */
export function extractResourceFromPath(path: string): string | null {
  // Remove path parameters
  const cleaned = path.replace(/\{[^}]+\}/g, "");

  // Split by / and filter empty
  const parts = cleaned.split("/").filter(Boolean);

  // Get last non-empty part
  return parts[parts.length - 1] ?? null;
}
