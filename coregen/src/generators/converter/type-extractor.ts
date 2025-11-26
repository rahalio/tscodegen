/**
 * Type Extractor - extracts exported types from types.ts content
 */

import { isObjectType, type OpenAPISpec } from "./schema-validator.js";

/**
 * Extract exported types from types.ts content
 * Returns Map<exportedName, schemaName>
 */
export function extractExportedTypes(
  typesContent: string,
  _domain: string,
  spec: OpenAPISpec
): Map<string, string> {
  const typeRegex = /export type (\w+) = components\["schemas"\]\["(\w+)"\]/g;
  const types = new Map<string, string>(); // Map<exportedName, schemaName>
  let match;

  while ((match = typeRegex.exec(typesContent)) !== null) {
    const exportedName = match[1];
    const schemaName = match[2];

    if (!exportedName || !schemaName) continue;

    // Skip utility types (Response, Input, Params, Request, Error, etc.)
    if (shouldSkipType(exportedName) && isObjectType(schemaName, spec)) {
      types.set(exportedName, schemaName);
    }
  }

  return types;
}

/**
 * Check if type should be skipped (utility types)
 */
function shouldSkipType(exportedName: string): boolean {
  // Skip if contains any utility suffix
  if (
    exportedName.includes("Response") ||
    exportedName.includes("Input") ||
    exportedName.includes("Params") ||
    exportedName.includes("Request") ||
    exportedName.includes("Error") ||
    exportedName.includes("Envelope") ||
    exportedName.includes("Meta") ||
    exportedName.includes("Problem") ||
    exportedName.includes("Info")
  ) {
    return false;
  }

  // Skip if too short (likely not an entity)
  if (exportedName.length <= 2) {
    return false;
  }

  return true;
}
