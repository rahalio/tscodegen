/**
 * Schema Extractor - extracts schema information from generated types
 */

import {
  Project,
  SyntaxKind,
  InterfaceDeclaration,
  TypeLiteralNode,
} from "ts-morph";

/**
 * Shared types that should NOT be exported from domain files
 */
const SHARED_TYPES = new Set([
  "DataEnvelope",
  "PagedDataEnvelope",
  "ErrorEnvelope",
  "Problem",
  "PageInfo",
  "ResponseMeta",
  "Timestamp",
  "NullableTimestamp",
]);

/**
 * Find the operations interface in the generated types
 */
export function findOperationsInterface(
  project: Project
): InterfaceDeclaration {
  const sourceFiles = project.getSourceFiles();

  for (const sf of sourceFiles) {
    const iface = sf.getInterface("operations");
    if (iface) return iface;
  }

  throw new Error(
    'Could not find interface "operations" in generated types file.'
  );
}

/**
 * Get all schema names from components.schemas
 */
export function getSchemaNames(project: Project): string[] {
  const sourceFiles = project.getSourceFiles();

  for (const sf of sourceFiles) {
    const componentsIface = sf.getInterface("components");
    if (!componentsIface) continue;

    const schemasProp = componentsIface
      .getProperties()
      .find((p) => cleanPropertyName(p.getName()) === "schemas");

    if (!schemasProp) continue;

    const typeNode = schemasProp.getTypeNode();
    if (!typeNode || typeNode.getKind() !== SyntaxKind.TypeLiteral) continue;

    const typeLit = typeNode as TypeLiteralNode;
    const props = typeLit.getMembers();

    return props.map((p: any) => cleanPropertyName(p.getName()));
  }

  throw new Error(
    'Could not find "components.schemas" type literal in generated types file.'
  );
}

/**
 * Check if schema should be skipped
 */
export function skipSchema(schemaName: string): boolean {
  // Skip Response wrappers
  if (schemaName.endsWith("Response")) {
    return true;
  }

  // Skip shared types
  if (SHARED_TYPES.has(schemaName)) {
    return true;
  }

  return false;
}

/**
 * Clean property name (remove quotes/backticks)
 */
export function cleanPropertyName(raw: string): string {
  return raw.replace(/^["'`]/, "").replace(/["'`]$/, "");
}
