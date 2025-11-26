/**
 * CRUD Detector - detects CRUD and action operations
 */

import { camelCase } from "../../utils/string.js";
import type { ResourceOperation } from "./resource-extractor.js";

/**
 * CRUD operation flags
 */
export interface CrudOperations {
  hasCreate: boolean;
  hasUpdate: boolean;
  hasUpdateWithId: boolean; // UPDATE with entity ID parameter
  hasUpdateWithoutId: boolean; // UPDATE without ID (action-like)
  hasList: boolean;
  hasGet: boolean;
  hasDelete: boolean;
}

/**
 * Action operation
 */
export interface ActionOperation {
  verb: string;
  method: string;
}

/**
 * Check if operation has an entity ID parameter (not orgId)
 * Checks BOTH path-level and operation-level parameters
 */
function hasEntityIdParameter(operation: any): boolean {
  // Merge path-level and operation-level parameters
  // Filter out $ref objects - only check resolved parameters with 'name' property
  const pathParams = operation.pathItem?.parameters || [];
  const opParams = operation.operation?.parameters || [];
  const resolvedPathParams = pathParams.filter((p: any) => p.name && !p.$ref);
  const allParams = [...resolvedPathParams, ...opParams];

  return allParams.some(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );
}

/**
 * Detect CRUD operations for a resource
 */
export function detectCrudOperations(
  operations: ResourceOperation[]
): CrudOperations {
  const updateOps = operations.filter((o) => o.verb === "Update");

  return {
    hasCreate: operations.some((o) => o.verb === "Create"),
    hasUpdate: updateOps.length > 0,
    hasUpdateWithId: updateOps.some((o) => hasEntityIdParameter(o)),
    hasUpdateWithoutId: updateOps.some((o) => !hasEntityIdParameter(o)),
    hasList: operations.some((o) => o.verb === "List"),
    hasGet: operations.some((o) => o.verb === "Get"),
    hasDelete: operations.some((o) =>
      ["Delete", "Revoke", "Cancel"].includes(o.verb)
    ),
  };
}

/**
 * Detect action operations (non-CRUD)
 */
export function detectActionOperations(
  operations: ResourceOperation[]
): ActionOperation[] {
  const actionVerbs = [
    "Approve",
    "Reject",
    "Cancel",
    "Revoke",
    "Upsert",
    "Publish",
    "Send",
    "Execute",
    "Open",
    "Close",
    "Trigger",
    "Process",
    "Sync",
  ];

  return operations
    .filter((o) => actionVerbs.includes(o.verb))
    .map((o) => ({
      verb: o.verb,
      method: camelCase(o.verb),
    }));
}
