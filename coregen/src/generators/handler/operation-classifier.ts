/**
 * Operation Classifier - identifies operation types and characteristics
 */

/**
 * Check if operation is an action (non-CRUD verb)
 */
export function isActionOperation(verb: string): boolean {
  const actionVerbs = [
    "refresh",
    "rotate",
    "approve",
    "reject",
    "cancel",
    "submit",
    "verify",
    "activate",
    "deactivate",
    "enable",
    "disable",
    "suspend",
    "resume",
  ];

  return actionVerbs.includes(verb.toLowerCase());
}

/**
 * Check if UPDATE operation has no entity ID parameter
 */
export function isUpdateWithoutId(verb: string, operation: any): boolean {
  if (verb.toLowerCase() !== "update") {
    return false;
  }

  const hasEntityId = operation.parameters?.some(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  return !hasEntityId;
}

/**
 * Determine if operation should use list pagination
 */
export function isListOperation(verb: string): boolean {
  return verb.toLowerCase() === "list";
}

/**
 * Check if operation has request body
 */
export function hasRequestBody(operation: any): boolean {
  return operation.requestBody !== undefined;
}
