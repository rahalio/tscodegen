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
 * Detect CRUD operations for a resource
 */
export function detectCrudOperations(
  operations: ResourceOperation[]
): CrudOperations {
  return {
    hasCreate: operations.some((o) => o.verb === "Create"),
    hasUpdate: operations.some((o) => o.verb === "Update"),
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
