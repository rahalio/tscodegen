/**
 * Resource Extractor - extracts resource information from OpenAPI operations
 */

import type { Operation } from "../../core/context.js";
import { pascalCase, singularize } from "../../utils/string.js";

/**
 * Resource operation
 */
export interface ResourceOperation {
  verb: string;
  resource: string;
  operationId: string;
  operation: Operation;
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
 * Group operations by resource
 */
export function groupOperationsByResource(
  operations: Array<{ path: string; method: string; operation: Operation }>
): Map<string, ResourceOperation[]> {
  const groups = new Map<string, ResourceOperation[]>();

  for (const { operation } of operations) {
    if (!operation.operationId) continue;

    // Skip operations with "ById" suffix
    if (operation.operationId.endsWith("ById")) {
      continue;
    }

    // Extract verb and resource
    const extracted = extractVerbAndResource(operation.operationId);
    if (!extracted) continue;

    const { verb, resource } = extracted;

    // Singularize resource
    const singular = singularize(resource);

    // Skip action-like resources without proper entity types
    if (shouldSkipActionResource(singular, verb)) {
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
      requestBodyType: null,
      paramsType: null,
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
