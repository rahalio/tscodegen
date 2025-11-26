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
export function isUpdateWithoutId(
  verb: string,
  operation: any,
  pathParams?: any[]
): boolean {
  if (verb.toLowerCase() !== "update") {
    return false;
  }

  // Merge path-level and operation-level parameters
  // Filter out $ref objects - only check resolved parameters with 'name' property
  const opParams = operation.parameters || [];
  const resolvedPathParams = pathParams
    ? pathParams.filter((p: any) => p.name && !p.$ref)
    : [];
  const allParams = [...resolvedPathParams, ...opParams];

  // DEBUG: Log for updateApiKey
  if (operation.operationId === "updateApiKey") {
    console.log("[DEBUG] updateApiKey check:");
    console.log("  pathParams:", JSON.stringify(pathParams, null, 2));
    console.log(
      "  resolvedPathParams:",
      JSON.stringify(resolvedPathParams, null, 2)
    );
    console.log("  opParams:", JSON.stringify(opParams, null, 2));
    console.log("  allParams:", JSON.stringify(allParams, null, 2));
  }

  const hasEntityId = allParams.some(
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
