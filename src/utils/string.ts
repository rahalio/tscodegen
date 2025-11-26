/**
 * String utility functions for code generation
 */

import pluralizeLib from "pluralize";

/**
 * Convert string to PascalCase
 */
export function pascalCase(str: string): string {
  return str
    .replace(/[_\-\s]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ""))
    .replace(/^(.)/, (c) => c.toUpperCase());
}

/**
 * Convert string to camelCase
 */
export function camelCase(str: string): string {
  const pascal = pascalCase(str);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

/**
 * Convert string to kebab-case
 */
export function kebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/[\s_]+/g, "-")
    .toLowerCase();
}

/**
 * Convert string to snake_case
 */
export function snakeCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .replace(/[\s\-]+/g, "_")
    .toLowerCase();
}

/**
 * Convert string to CONSTANT_CASE
 */
export function constantCase(str: string): string {
  return snakeCase(str).toUpperCase();
}

/**
 * Pluralize a word (simple English pluralization)
 * Uses the industry-standard 'pluralize' npm package
 */
export function pluralize(word: string): string {
  return pluralizeLib.plural(word);
}

/**
 * Singularize a word (simple English singularization)
 */
export function singularize(word: string): string {
  // Edge cases that should not be singularized
  const singularEdgeCases = new Set([
    "status",
    "liveness",
    "readiness",
    "class",
    "case",
  ]);

  if (singularEdgeCases.has(word.toLowerCase())) {
    return word;
  }

  // Words ending in 'ies' → 'y'
  if (word.endsWith("ies")) {
    return word.slice(0, -3) + "y";
  }

  // Words ending in 'ses', 'xes', 'zes' → remove 'es'
  if (word.endsWith("ses") || word.endsWith("xes") || word.endsWith("zes")) {
    return word.slice(0, -2);
  }

  // Words ending in 'ches', 'shes' → remove 'es'
  if (word.endsWith("ches") || word.endsWith("shes")) {
    return word.slice(0, -2);
  }

  // Words ending in 's' (but not 'ss') → remove 's'
  if (word.endsWith("s") && !word.endsWith("ss")) {
    return word.slice(0, -1);
  }

  return word;
}

/**
 * Capitalize first letter
 */
export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Uncapitalize first letter
 */
export function uncapitalize(str: string): string {
  return str.charAt(0).toLowerCase() + str.slice(1);
}

/**
 * Extract resource name from operationId
 * Examples:
 *   listMarkets → Market
 *   createOrder → Order
 *   getAuthSession → AuthSession
 */
export function extractResourceFromOperationId(
  operationId: string
): { resource: string; verb: string; originalResource: string } | null {
  const crudVerbs = ["list", "create", "get", "update", "delete", "patch"];

  for (const verb of crudVerbs) {
    if (operationId.startsWith(verb)) {
      const rawResource = operationId.slice(verb.length);
      const originalResource = pascalCase(rawResource);

      // Singularize for LIST operations to group items under singular resource
      // Example: listMarkets → Market (groups under /handlers/markets/)
      if (verb === "list" && rawResource.endsWith("s")) {
        return {
          verb,
          resource: pascalCase(singularize(rawResource)), // singular for grouping
          originalResource, // original plural for filename
        };
      }

      return {
        verb,
        resource: originalResource,
        originalResource,
      };
    }
  }

  return null;
}

/**
 * Generate TypeScript import statement
 */
export function generateImport(
  names: string[],
  from: string,
  options?: { type?: boolean; default?: boolean }
): string {
  if (names.length === 0) return "";

  const typePrefix = options?.type ? "type " : "";
  const nameList = names.join(", ");

  if (options?.default) {
    return `import ${typePrefix}${nameList} from "${from}";`;
  }

  return `import ${typePrefix}{ ${nameList} } from "${from}";`;
}

/**
 * Clean property name (remove quotes/backticks)
 */
export function cleanPropertyName(raw: string): string {
  return raw.replace(/^["'`]/, "").replace(/["'`]$/, "");
}

/**
 * Check if string is a valid TypeScript identifier
 */
export function isValidIdentifier(str: string): boolean {
  return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(str);
}

/**
 * Pluralize a resource name for directory naming
 *
 * Used by all generators (handlers, schemas, repositories) to ensure
 * consistent directory naming across the codebase.
 *
 * Handles edge cases where words ending in 'y' become 'ies':
 *   - "registry" → "registries"
 *   - "shareholder-registry" → "shareholder-registries"
 *
 * Also handles status (already plural, no change):
 *   - "status" → "status" (edge case, already plural)
 *
 * Examples:
 *   - "market" → "markets"
 *   - "status" → "status" (edge case)
 *   - "registry" → "registries" (y → ies)
 *   - "shareholder-registry" → "shareholder-registries" (compound words)
 *   - "certificate" → "certificates"
 *
 * @param resourceName The singular resource name (may be hyphenated)
 * @returns The pluralized resource name in kebab-case
 */
export function pluralizeResourceName(resourceName: string): string {
  // Edge cases that are already plural or shouldn't pluralize
  const pluralEdgeCases = new Set([
    "status",
    "liveness",
    "readiness",
    "class",
    "case",
  ]);

  // Check if entire resource or last part (after hyphen) matches edge case
  const lowerResource = resourceName.toLowerCase();
  if (pluralEdgeCases.has(lowerResource)) {
    return resourceName;
  }

  // For compound words (e.g., "shareholder-registry"), check the last part
  const parts = lowerResource.split("-");
  if (parts.length > 1) {
    const lastPart = parts[parts.length - 1];
    if (lastPart && pluralEdgeCases.has(lastPart)) {
      return resourceName; // Don't pluralize if last part is edge case
    }
  }

  // Use pluralize library for normal pluralization
  return pluralize(resourceName);
}

/**
 * Escape string for use in TypeScript string literal
 */
export function escapeStringLiteral(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t");
}
