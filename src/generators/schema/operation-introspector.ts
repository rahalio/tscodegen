/**
 * Operation Introspector - extracts operation info from OpenAPI spec
 */

import type { OpenAPISpec, Operation, Schema } from "../../core/context.js";
import { singularize, pluralizeResourceName } from "../../utils/string.js";

/**
 * Edge cases: words ending in 's' that should NEVER be singularized
 */
export const SINGULARIZATION_EDGE_CASES = new Set([
  "status",
  "liveness",
  "readiness",
  "class",
  "case",
]);

/**
 * Verb keywords for nested path detection
 */
export const VERB_KEYWORDS = new Set([
  "approve",
  "reject",
  "cancel",
  "release",
  "settle",
  "cast",
  "vote",
  "lock",
  "verify",
  "sync",
  "resend",
  "trigger",
  "pause",
  "resume",
  "process",
  "enqueue",
  "mutate",
  "migrate",
  "refresh",
  "request",
]);

/**
 * Parameter info
 */
export interface ParamInfo {
  schema: Schema;
  required: boolean;
}

/**
 * Extracted operation info
 */
export interface OperationInfo {
  operationId: string;
  method: string;
  path: string;
  resource: string;
  verb: string;
  uniqueKey: string;
  pathParams: Record<string, ParamInfo>;
  queryParams: Record<string, ParamInfo>;
  requestSchema: string | null;
  responseSchema: string | null;
  operation: Operation;
}

/**
 * Introspect OpenAPI spec and extract operation info
 */
export function introspectOpenAPI(spec: OpenAPISpec): OperationInfo[] {
  const operations: OperationInfo[] = [];
  const paths = spec.paths || {};
  const schemas = spec.components?.schemas || {};

  for (const [pathPattern, pathItem] of Object.entries(paths)) {
    const methods = ["get", "post", "put", "patch", "delete"] as const;

    for (const method of methods) {
      const operation = pathItem[method];
      if (!operation || !operation.operationId) continue;

      // Extract resource from operationId (CRUD-only pattern)
      let resource = extractResourceFromOperationId(operation.operationId);
      if (!resource) {
        resource = extractResourceFromPath(pathPattern);
      }

      const verb = extractVerbFromOperationId(operation.operationId);
      const uniqueKey = `${verb}-${resource}-${operation.operationId}`;

      const pathParams = extractPathParameters(pathPattern, operation);
      const queryParams = extractQueryParameters(operation);
      const requestSchema = extractRequestSchema(operation, spec);
      const responseSchema = extractResponseSchema(operation, schemas);

      operations.push({
        operationId: operation.operationId,
        method: method.toUpperCase(),
        path: pathPattern,
        resource,
        verb,
        uniqueKey,
        pathParams,
        queryParams,
        requestSchema,
        responseSchema,
        operation,
      });
    }
  }

  return operations;
}

/**
 * Extract resource from operationId (CRUD-only pattern)
 */
function extractResourceFromOperationId(operationId: string): string | null {
  const match = operationId.match(/^(create|list|get|update|delete)(.+)$/i);
  if (!match || !match[1] || !match[2]) return null;

  const verb = match[1].toLowerCase();
  let resource = match[2];

  // For list operations, ensure plural; for others, singularize
  if (verb === "list") {
    // LIST operations should use plural resource names
    resource = pluralizeResourceName(resource);
  } else {
    resource = singularizeResource(resource);
  }

  return resource;
}

/**
 * Extract resource from path (fallback)
 */
function extractResourceFromPath(pathPattern: string): string {
  const pathStr = pathPattern.replace(/^\/|\/$/g, "");
  const segments = pathStr.split("/");
  const nonParamSegments = segments.filter((s) => !s.startsWith("{"));

  const skipPrefixes = ["orgs", "reports", "org", "api", "v1", "v2"];
  const filtered = nonParamSegments.filter((r) => !skipPrefixes.includes(r));

  if (filtered.length === 0) return "unknown";
  if (filtered.length === 1) return filtered[0] ?? "unknown";

  const lastSegment = filtered[filtered.length - 1];
  if (!lastSegment) return "unknown";

  if (VERB_KEYWORDS.has(lastSegment.toLowerCase())) {
    return filtered[filtered.length - 2] ?? lastSegment;
  }

  return lastSegment;
}

/**
 * Extract verb from operationId
 */
function extractVerbFromOperationId(operationId: string): string {
  const lowerOp = operationId.toLowerCase();

  if (operationId.includes("ByYear")) return "get-by-year";
  if (operationId.includes("ById")) return "get";

  if (lowerOp.startsWith("create")) return "create";
  if (lowerOp.startsWith("get") || lowerOp.startsWith("fetch")) return "get";
  if (lowerOp.startsWith("list") || lowerOp.startsWith("query")) return "list";
  if (lowerOp.startsWith("update")) return "update";
  if (lowerOp.startsWith("delete") || lowerOp.startsWith("remove"))
    return "delete";

  // Action verbs
  if (lowerOp.includes("cancel")) return "cancel";
  if (lowerOp.includes("approve")) return "approve";
  if (lowerOp.includes("reject")) return "reject";
  if (lowerOp.includes("upsert")) return "upsert";

  return "action";
}

/**
 * Singularize with edge case handling
 */
export function singularizeResource(word: string): string {
  if (SINGULARIZATION_EDGE_CASES.has(word.toLowerCase())) {
    return word;
  }

  return singularize(word);
}

/**
 * Extract path parameters
 */
function extractPathParameters(
  pathPattern: string,
  operation: Operation
): Record<string, ParamInfo> {
  const params: Record<string, ParamInfo> = {};
  const paramNames = (pathPattern.match(/{(\w+)}/g) || []).map((p) =>
    p.slice(1, -1)
  );

  const operationParams = operation.parameters || [];
  for (const param of operationParams) {
    if (
      "in" in param &&
      param.in === "path" &&
      "name" in param &&
      paramNames.includes(param.name)
    ) {
      params[param.name] = {
        schema: param.schema || { type: "string" },
        required: "required" in param ? param.required !== false : true,
      };
    }
  }

  // Infer missing path params
  for (const name of paramNames) {
    if (!params[name]) {
      params[name] = {
        schema: { type: "string" },
        required: true,
      };
    }
  }

  return params;
}

/**
 * Extract query parameters
 */
function extractQueryParameters(
  operation: Operation
): Record<string, ParamInfo> {
  const params: Record<string, ParamInfo> = {};
  const operationParams = operation.parameters || [];

  for (const param of operationParams) {
    if ("in" in param && param.in === "query" && "name" in param) {
      params[param.name] = {
        schema: param.schema || { type: "string" },
        required: "required" in param ? param.required === true : false,
      };
    }
  }

  return params;
}

/**
 * Extract request schema from requestBody
 */
function extractRequestSchema(
  operation: Operation,
  spec: OpenAPISpec
): string | null {
  const requestBody = operation.requestBody;
  if (!requestBody) return null;

  // Helper to extract schema from content
  const extractSchemaFromContent = (content: any): string | null => {
    if (!content) return null;

    // Try application/json first
    if (content["application/json"]?.schema?.$ref) {
      return content["application/json"].schema.$ref.split("/").pop() || null;
    }

    // Try multipart/form-data (for file uploads)
    if (content["multipart/form-data"]?.schema?.$ref) {
      return (
        content["multipart/form-data"].schema.$ref.split("/").pop() || null
      );
    }

    return null;
  };

  // Case 1: Direct schema reference
  if ("content" in requestBody) {
    const directSchema = extractSchemaFromContent(requestBody.content);
    if (directSchema) return directSchema;
  }

  // Case 2: RequestBody component reference
  if ("$ref" in requestBody && requestBody.$ref) {
    const refName = requestBody.$ref.split("/").pop();
    if (!refName) return null;

    const requestBodies = spec.components?.requestBodies;
    if (!requestBodies) return null;

    const requestBodyDef = requestBodies[refName];
    if (requestBodyDef && "content" in requestBodyDef) {
      return extractSchemaFromContent(requestBodyDef.content);
    }
  }

  return null;
}

/**
 * Extract response schema with allOf/anyOf handling
 */
function extractResponseSchema(
  operation: Operation,
  schemas: Record<string, Schema>
): string | null {
  const responses = operation.responses;
  if (!responses) return null;

  const successResponse =
    responses["200"] ||
    responses["201"] ||
    Object.values(responses).find((r) => "content" in r && r.content);

  if (!successResponse || !("content" in successResponse)) return null;
  const schema = successResponse.content?.["application/json"]?.schema;
  if (!schema) return null;

  // Handle allOf
  if ("allOf" in schema && schema.allOf) {
    const merged = mergeAllOf(schema.allOf, schemas);
    if (merged.properties?.data) {
      return resolveSchema(merged.properties.data);
    }
    return resolveSchema(merged);
  }

  // Handle anyOf
  if ("anyOf" in schema && schema.anyOf && schema.anyOf.length > 0) {
    const first = schema.anyOf[0];
    if (!first) return null;

    if ("properties" in first && first.properties?.data) {
      return resolveSchema(first.properties.data);
    }
    return resolveSchema(first);
  }

  // Envelope with "data" property
  if ("properties" in schema && schema.properties?.data) {
    return resolveSchema(schema.properties.data);
  }

  // Direct $ref
  return resolveSchema(schema);
}

/**
 * Merge allOf schemas
 */
function mergeAllOf(allOf: Schema[], schemas: Record<string, Schema>): Schema {
  const merged: Schema = { properties: {} };

  for (const part of allOf) {
    const resolved = resolveSchemaRef(part, schemas);
    if ("properties" in resolved && resolved.properties) {
      merged.properties = { ...merged.properties, ...resolved.properties };
    }
    if ("required" in resolved && resolved.required) {
      merged.required = [...(merged.required || []), ...resolved.required];
    }
  }

  return merged;
}

/**
 * Resolve schema $ref
 */
function resolveSchemaRef(
  schema: Schema,
  schemas: Record<string, Schema>
): Schema {
  if ("$ref" in schema && schema.$ref) {
    const refName = schema.$ref.split("/").pop();
    if (refName && schemas[refName]) {
      return schemas[refName];
    }
  }
  return schema;
}

/**
 * Resolve schema to name
 */
function resolveSchema(schema: Schema): string | null {
  if (!schema) return null;
  if ("$ref" in schema && schema.$ref) {
    return schema.$ref.split("/").pop() || null;
  }
  return null;
}
