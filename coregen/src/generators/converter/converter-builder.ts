/**
 * Converter Builder - generates converter function code
 */

import { camelCase, pascalCase } from "../../utils/string.js";

/**
 * Generate converter function for an entity
 */
export function generateConverterFunction(entityName: string): string {
  const converterName = `${camelCase(entityName)}ToApi`;
  const paramName = camelCase(entityName);

  return `/**
 * Convert ${entityName} domain entity to API response
 * Uses structural typing to accept repository output (may include extra fields from Zod passthrough)
 */
export function ${converterName}(${paramName}: ${entityName}): ${entityName} {
  return ConverterPresets.standardApiResponse(${paramName}) as ${entityName};
}`;
}

/**
 * Generate complete converter file content
 */
export function generateConverterFile(
  domain: string,
  exportedTypes: Map<string, string>
): string {
  const domainTitle = domain
    .split("-")
    .map((w) => pascalCase(w))
    .join(" ");

  // No entities case
  if (exportedTypes.size === 0) {
    return `/**
 * ${domainTitle} Domain Converters
 *
 * Thin wrappers around centralized converters
 * Converts between domain types (with Date objects) and API types (with ISO strings)
 *
 * NOTE: No entities found for this domain
 */

import { ConverterPresets } from "../../shared/helpers/core-converters";
`;
  }

  // Build imports
  const imports = Array.from(exportedTypes.keys())
    .map((name) => `  ${name},`)
    .join("\n");

  // Build converter functions
  const converters = Array.from(exportedTypes.keys())
    .map((name) => generateConverterFunction(name))
    .join("\n\n");

  return `/**
 * ${domainTitle} Domain Converters
 *
 * Thin wrappers around centralized converters (packages/core/src/shared/helpers/core-converters.ts)
 * Converts between domain types (with Date objects) and API types (with ISO strings)
 *
 * Naming convention: {entity}ToApi (camelCase)
 */

import { ConverterPresets } from "../../shared/helpers/core-converters";
import type {
${imports}
} from "../types";

${converters}
`;
}
