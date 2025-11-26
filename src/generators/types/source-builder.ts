/**
 * Source Builder - builds domain types source code
 */

import { InterfaceDeclaration } from "ts-morph";
import { pascalCase } from "../../utils/string.js";
import { skipSchema } from "./schema-extractor.js";
import type { CrudResource } from "./resource-detector.js";
import { detectResponseCode } from "./response-detector.js";

const VERSION = "v2.0.0";

/**
 * Build domain types source code
 */
export function buildDomainTypesSource(
  domainName: string,
  relativeImportPath: string,
  schemas: string[],
  resources: CrudResource[],
  operationsIface: InterfaceDeclaration
): string {
  const exportedTypes = new Set<string>();
  const lines: string[] = [];

  const timestamp = new Date().toISOString();

  // Header
  lines.push(
    "/**",
    ` * ${pascalCase(domainName)} Domain Types`,
    " *",
    " * Auto-generated from OpenAPI spec",
    ` * Generator: types-generator ${VERSION}`,
    ` * Generated: ${timestamp}`,
    " *",
    " * This file re-exports types from generated OpenAPI types and adds",
    " * convenient type aliases for handlers (response types, etc.)",
    " *",
    " * ⚠️ DO NOT EDIT MANUALLY - this file is auto-generated",
    " */",
    "",
    `import type { components, operations } from "${relativeImportPath}";`,
    "",
    "// ============================================================================",
    "// Re-export all generated types",
    "// ============================================================================",
    "",
    "export type { components, operations };",
    "",
    "// ============================================================================",
    "// Convenient Type Aliases for Schemas",
    "// ============================================================================",
    ""
  );

  // Export domain-specific schemas
  for (const schemaName of schemas) {
    if (skipSchema(schemaName)) {
      continue;
    }

    if (exportedTypes.has(schemaName)) {
      continue;
    }

    lines.push(
      `export type ${schemaName} = components["schemas"]["${schemaName}"];`
    );
    exportedTypes.add(schemaName);
  }

  // Export operation response types
  lines.push(
    "",
    "// ============================================================================",
    "// Operation Response Types",
    "// ============================================================================",
    "// These types are used by handlers for type-safe response envelopes",
    ""
  );

  for (const resource of resources) {
    // Create operation
    if (resource.ops.create) {
      const typeName = `${pascalCase(resource.ops.create)}Response`;
      const { code, hasJson } = detectResponseCode(
        operationsIface,
        resource.ops.create,
        "201"
      );
      if (hasJson) {
        lines.push(
          `export type ${typeName} = operations["${resource.ops.create}"]["responses"]["${code}"]["content"]["application/json"];`
        );
      }
    }

    // Get operation
    if (resource.ops.get) {
      const typeName = `${pascalCase(resource.ops.get)}Response`;
      const { code, hasJson } = detectResponseCode(
        operationsIface,
        resource.ops.get,
        "200"
      );
      if (hasJson) {
        lines.push(
          `export type ${typeName} = operations["${resource.ops.get}"]["responses"]["${code}"]["content"]["application/json"];`
        );
      }
    }

    // List operation
    if (resource.ops.list) {
      const typeName = `${pascalCase(resource.ops.list)}Response`;
      const { code, hasJson } = detectResponseCode(
        operationsIface,
        resource.ops.list,
        "200"
      );
      if (hasJson) {
        lines.push(
          `export type ${typeName} = operations["${resource.ops.list}"]["responses"]["${code}"]["content"]["application/json"];`
        );
      }
    }

    // Update operation
    if (resource.ops.update) {
      const typeName = `${pascalCase(resource.ops.update)}Response`;
      const { code, hasJson } = detectResponseCode(
        operationsIface,
        resource.ops.update,
        "200"
      );
      if (hasJson) {
        lines.push(
          `export type ${typeName} = operations["${resource.ops.update}"]["responses"]["${code}"]["content"]["application/json"];`
        );
      }
    }

    // Delete operations return void (204), so we skip them
  }

  lines.push("");
  return lines.join("\n");
}
