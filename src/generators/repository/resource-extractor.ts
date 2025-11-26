/**
 * Resource Extractor - extracts resource information from OpenAPI operations
 */

import type { Operation } from "../../core/context.js";
import { pascalCase, singularize } from "../../utils/string.js";
import type { OpenAPISpec } from "../../core/context.js";
import type { Logger } from "../../core/logger.js";

/**
 * Resource operation
 */
export interface ResourceOperation {
  verb: string;
  resource: string;
  operationId: string;
  operation: Operation;
  path?: any; // Path string
  pathItem?: any; // Path object for accessing path-level parameters
  requestBodyType?: string | null;
  paramsType?: string | null;
}

/**
 * Verb patterns to detect in operationIds
 */
const VERB_PATTERNS = [
  "create",
  "update",
  "list",
  "get",
  "delete",
  "cancel",
  "revoke",
  "approve",
  "reject",
  "upsert",
  "publish",
  "query",
  "send",
  "initiate",
  "request",
  "execute",
  "open",
  "close",
  "trigger",
  "process",
  "sync",
];

/**
 * Action-like resources that should skip non-GET/LIST operations
 * NOTE: If an action-like resource has CREATE/UPDATE operations in the spec,
 * they will still be included (we don't skip them anymore to support handlers)
 */
const ACTION_LIKE_RESOURCES = [
  "Deposit",
  "Withdrawal",
  "Transfer",
  "Payment",
  "Refund",
  "Content",
  "Signature",
  "Status",
  "Balance",
];

/**
 * Skip statistics for resource grouping
 */
export interface ResourceGroupingStats {
  totalOperations: number;
  skipped: {
    noOperationId: number;
    endsWithById: number;
    verbExtractionFailed: number;
    actionLikeResource: number;
  };
  groupedResources: number;
}

/**
 * Group operations by resource
 */
export function groupOperationsByResource(
  operations: Array<{
    path: string;
    method: string;
    operation: Operation;
    pathItem?: any;
  }>,
  spec?: OpenAPISpec,
  logger?: Logger
): Map<string, ResourceOperation[]> {
  const groups = new Map<string, ResourceOperation[]>();
  const skipStats = {
    noOperationId: 0,
    endsWithById: 0,
    verbExtractionFailed: 0,
    actionLikeResource: 0,
  };

  for (const { path, operation, pathItem } of operations) {
    if (!operation.operationId) {
      skipStats.noOperationId++;
      logger?.debug(`Skipping operation at ${path}: no operationId`);
      continue;
    }

    // Skip operations with "ById" suffix
    if (operation.operationId.endsWith("ById")) {
      skipStats.endsWithById++;
      logger?.debug(`Skipping ${operation.operationId}: ends with "ById"`);
      continue;
    }

    // Extract verb and resource
    const extracted = extractVerbAndResource(operation.operationId);
    if (!extracted) {
      skipStats.verbExtractionFailed++;
      logger?.debug(
        `Skipping ${operation.operationId}: verb extraction failed (no matching verb pattern)`
      );
      continue;
    }

    const { verb, resource } = extracted;

    // For list operations, try to infer the actual entity from the response schema
    let actualResource = resource;
    if (verb.toLowerCase() === "list" && spec) {
      const responseEntity = extractEntityFromListResponse(
        operation,
        spec,
        logger
      );
      if (responseEntity) {
        logger?.debug(
          `Smart entity detection: ${operation.operationId} → ${responseEntity} (was ${resource})`
        );
        actualResource = responseEntity;
      }
    }

    // Singularize resource
    const singular = singularize(actualResource);

    // Skip action-like resources for CREATE/UPDATE operations that don't have entity ID parameters
    // This distinguishes between:
    // - createTransfer (action-like, no ID) - skip
    // - updateTransfer (has transferId parameter) - include
    // We check if the operation has an entity ID parameter to determine if it's a true CRUD operation
    const hasEntityId =
      operation.parameters?.some(
        (p: any) =>
          p.in === "path" &&
          p.name.toLowerCase().endsWith("id") &&
          p.name !== "orgId"
      ) ||
      pathItem?.parameters?.some(
        (p: any) =>
          p.in === "path" &&
          p.name?.toLowerCase().endsWith("id") &&
          p.name !== "orgId"
      );

    if (shouldSkipActionResource(singular, verb) && !hasEntityId) {
      skipStats.actionLikeResource++;
      logger?.debug(
        `Skipping ${operation.operationId}: action-like resource "${singular}" with verb "${verb}" (no entity ID parameter)`
      );
      continue;
    }

    if (!groups.has(singular)) {
      groups.set(singular, []);
    }

    groups.get(singular)!.push({
      verb,
      resource: singular,
      operationId: operation.operationId,
      operation,
      path,
      pathItem,
      requestBodyType: null,
      paramsType: null,
    });
  }

  // Log summary statistics
  const totalSkipped =
    skipStats.noOperationId +
    skipStats.endsWithById +
    skipStats.verbExtractionFailed +
    skipStats.actionLikeResource;

  if (logger && totalSkipped > 0) {
    logger.info(`Resource grouping complete:`, {
      totalOperations: operations.length,
      groupedResources: groups.size,
      skipped: skipStats,
    });
  }

  return groups;
}

/**
 * Extract verb and resource from operationId
 */
function extractVerbAndResource(
  operationId: string
): { verb: string; resource: string } | null {
  for (const v of VERB_PATTERNS) {
    if (operationId.toLowerCase().startsWith(v)) {
      const verb = pascalCase(v);
      const resource = operationId.slice(v.length);
      return { verb, resource };
    }
  }

  return null;
}

/**
 * Check if action-like resource should be skipped
 */
function shouldSkipActionResource(resource: string, verb: string): boolean {
  return (
    ACTION_LIKE_RESOURCES.includes(resource) &&
    verb !== "Get" &&
    verb !== "List"
  );
}

/**
 * Extract the actual entity type from a list operation's response schema
 * For example, listTransferRequests might return Transfer[], not TransferRequest[]
 *
 * Handles multiple response structures:
 * 1. Direct $ref to response schema
 * 2. allOf with base envelope + data structure
 * 3. Nested data.items.items.$ref structure
 * 4. data.data.items.items.$ref (double-nested data)
 */
function extractEntityFromListResponse(
  operation: Operation,
  spec: OpenAPISpec,
  logger?: Logger
): string | null {
  try {
    // Get the 200 response
    const response200 = operation.responses?.["200"];
    if (!response200) {
      logger?.debug(`No 200 response found for ${operation.operationId}`);
      return null;
    }

    // Get the JSON content schema
    const jsonContent = response200.content?.["application/json"];
    if (!jsonContent || !jsonContent.schema) {
      logger?.debug(`No JSON schema found for ${operation.operationId}`);
      return null;
    }

    let schema: any = jsonContent.schema;

    // Handle $ref - resolve it first
    if ("$ref" in schema && typeof schema.$ref === "string") {
      const refName = schema.$ref.split("/").pop();
      if (!refName) {
        logger?.debug(`Invalid $ref format: ${schema.$ref}`);
        return null;
      }
      const resolvedSchema = spec.components?.schemas?.[refName];
      if (!resolvedSchema) {
        logger?.debug(`Schema not found: ${refName}`);
        return null;
      }
      schema = resolvedSchema;
    }

    // Handle allOf (common pattern for extending base responses)
    if ("allOf" in schema && Array.isArray(schema.allOf)) {
      // Find the item with properties (skip base envelope $refs)
      // We need to merge properties from allOf items, but prioritize non-$ref items
      let mergedProperties: any = {};
      for (const item of schema.allOf) {
        // Resolve $refs in allOf items
        let itemSchema = item;
        if ("$ref" in item && typeof item.$ref === "string") {
          const refName = item.$ref.split("/").pop();
          if (refName) {
            const resolved = spec.components?.schemas?.[refName];
            if (resolved) {
              itemSchema = resolved;
              // If it's a base envelope (PagedDataEnvelope, DataEnvelope), skip its properties
              // as they're just wrappers
              if (
                refName.includes("Envelope") ||
                refName.includes("Response") ||
                !("properties" in itemSchema)
              ) {
                continue;
              }
            } else {
              continue;
            }
          } else {
            continue;
          }
        }
        // Merge properties from this item
        if ("properties" in itemSchema && itemSchema.properties) {
          mergedProperties = { ...mergedProperties, ...itemSchema.properties };
        }
      }
      // If we found merged properties, use them
      if (Object.keys(mergedProperties).length > 0) {
        schema = { type: "object", properties: mergedProperties };
      } else {
        // Fallback: use the last non-$ref item with properties
        for (const item of schema.allOf.reverse()) {
          if (!("$ref" in item) && "properties" in item) {
            schema = item;
            break;
          }
        }
      }
    }

    // Navigate through the response structure to find the entity array
    // Patterns:
    // 1. properties.data.properties.items.items.$ref (PagedDataEnvelope pattern)
    // 2. properties.data.$ref (simple DataEnvelope pattern)
    // 3. properties.data.properties.data.properties.items.items.$ref (double-nested)
    const findEntityInProperties = (props: any, path = ""): string | null => {
      if (!props || typeof props !== "object") return null;

      // Check for direct items array with $ref
      if (props.items) {
        if (props.items.$ref && typeof props.items.$ref === "string") {
          const entityName = props.items.$ref.split("/").pop();
          logger?.debug(`Found entity at ${path}.items: ${entityName}`);
          return entityName || null;
        }
        // Check nested items.items.$ref (array of entities)
        if (
          props.items.items &&
          props.items.items.$ref &&
          typeof props.items.items.$ref === "string"
        ) {
          const entityName = props.items.items.$ref.split("/").pop();
          logger?.debug(`Found entity at ${path}.items.items: ${entityName}`);
          return entityName || null;
        }
        // Recursively check nested items structure
        if (props.items.properties) {
          const result = findEntityInProperties(
            props.items.properties,
            `${path}.items`
          );
          if (result) return result;
        }
      }

      // Check data property - it might be an object with properties
      if (props.data) {
        // If data has a direct $ref (simple DataEnvelope)
        if (props.data.$ref && typeof props.data.$ref === "string") {
          const entityName = props.data.$ref.split("/").pop();
          logger?.debug(`Found entity at ${path}.data: ${entityName}`);
          return entityName || null;
        }
        // If data has properties, recurse into them
        if (props.data.properties) {
          const dataResult = findEntityInProperties(
            props.data.properties,
            `${path}.data`
          );
          if (dataResult) return dataResult;
        }
        // If data is an object, recurse into it
        if (typeof props.data === "object" && !props.data.$ref) {
          const dataResult = findEntityInProperties(props.data, `${path}.data`);
          if (dataResult) return dataResult;
        }
      }

      // Check all properties recursively
      for (const [key, value] of Object.entries(props)) {
        if (key === "items" || key === "data") continue; // Already checked
        if (value && typeof value === "object") {
          // Check if it's a schema object with properties
          if ("properties" in value) {
            const result = findEntityInProperties(
              value.properties,
              `${path}.${key}`
            );
            if (result) return result;
          }
          // Or if it's a direct object, recurse
          else if (!("$ref" in value)) {
            const result = findEntityInProperties(value, `${path}.${key}`);
            if (result) return result;
          }
        }
      }

      return null;
    };

    if ("properties" in schema && schema.properties) {
      const entityName = findEntityInProperties(schema.properties, "root");
      if (entityName) {
        return entityName;
      }
    }

    logger?.debug(
      `Could not extract entity from response schema for ${operation.operationId}`
    );
    return null;
  } catch (error) {
    logger?.debug(
      `Error extracting entity from response: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
    return null;
  }
}
