/**
 * Resource Grouper - groups operations by resource
 */

import {
  singularizeResource,
  type OperationInfo,
} from "./operation-introspector.js";

/**
 * Resource group
 */
export interface ResourceGroup {
  [resource: string]: OperationInfo[];
}

/**
 * Group operations by resource
 */
export function groupOperationsByResource(
  operations: OperationInfo[]
): ResourceGroup {
  const grouped: ResourceGroup = {};

  for (const op of operations) {
    // Always group by singular resource name
    const groupKey = singularizeResource(op.resource);

    if (!grouped[groupKey]) {
      grouped[groupKey] = [];
    }

    grouped[groupKey].push(op);
  }

  return grouped;
}
