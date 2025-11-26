/**
 * Source Builder - builds domain types source code
 */

import { InterfaceDeclaration } from "ts-morph";
import { pascalCase, pluralize } from "../../utils/string.js";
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

  // Export operation input/request types
  lines.push(
    "",
    "// ============================================================================",
    "// Operation Input Types (Request Bodies)",
    "// ============================================================================",
    "// These types represent the input data for create/update operations",
    ""
  );

  /**
   * Check if an operation has a requestBody with application/json content
   */
  const hasRequestBody = (operationId: string): boolean => {
    try {
      const opProp = operationsIface.getProperty(operationId);
      if (!opProp) return false;

      const typeNode = opProp.getTypeNode();
      if (!typeNode) return false;

      const typeText = typeNode.getText();
      
      // Exclude operations where requestBody is never
      if (typeText.includes("requestBody?: never") || typeText.includes("requestBody: never")) {
        return false;
      }
      
      // Check if the operation type includes requestBody with application/json or multipart/form-data
      return (
        typeText.includes("requestBody") &&
        (typeText.includes('"application/json"') ||
          typeText.includes("'application/json'") ||
          typeText.includes('"multipart/form-data"') ||
          typeText.includes("'multipart/form-data'"))
      );
    } catch {
      return false;
    }
  };

  const inputTypes = new Set<string>();
  for (const resource of resources) {
    // Create input type
    if (resource.ops.create) {
      const inputTypeName = `Create${pascalCase(resource.name)}Input`;
      if (!inputTypes.has(inputTypeName) && hasRequestBody(resource.ops.create)) {
        // Check if operation has multipart/form-data instead of application/json
        // Note: requestBody might be a reference, so we check the type text for content type hints
        const opProp = operationsIface.getProperty(resource.ops.create);
        const typeText = opProp?.getTypeNode()?.getText() || "";
        
        // Try to detect content type from type text
        // If requestBody is a reference, we'll default to application/json and let TypeScript error if wrong
        // The user can manually fix if needed, or we could enhance this to resolve references
        let contentType = "application/json";
        if (typeText.includes('"multipart/form-data"') || typeText.includes("'multipart/form-data'")) {
          contentType = "multipart/form-data";
        }
        // Note: We don't use heuristics for content type detection because:
        // - createDocument uses multipart/form-data (file upload)
        // - createDocumentSignature uses application/json (signature request, not file upload)
        // TypeScript will error if we guess wrong, so defaulting to application/json is safer
        
        // Handle optional requestBody with NonNullable
        lines.push(
          `export type ${inputTypeName} = NonNullable<operations["${resource.ops.create}"]["requestBody"]>["content"]["${contentType}"];`
        );
        inputTypes.add(inputTypeName);
      }
    }

    // Update input type
    if (resource.ops.update) {
      const inputTypeName = `Update${pascalCase(resource.name)}Input`;
      if (!inputTypes.has(inputTypeName) && hasRequestBody(resource.ops.update)) {
        // Check if operation has multipart/form-data instead of application/json
        const opProp = operationsIface.getProperty(resource.ops.update);
        const typeText = opProp?.getTypeNode()?.getText() || "";
        const contentType = typeText.includes('"multipart/form-data"') ||
          typeText.includes("'multipart/form-data'")
          ? "multipart/form-data"
          : "application/json";
        
        // Handle optional requestBody with NonNullable
        lines.push(
          `export type ${inputTypeName} = NonNullable<operations["${resource.ops.update}"]["requestBody"]>["content"]["${contentType}"];`
        );
        inputTypes.add(inputTypeName);
      }
    }
  }

  // Export operation parameter types (for list/query operations)
  lines.push(
    "",
    "// ============================================================================",
    "// Operation Parameter Types (Query Parameters)",
    "// ============================================================================",
    "// These types represent query parameters for list/search operations",
    ""
  );

  const paramTypes = new Set<string>();
  for (const resource of resources) {
    // List params type
    if (resource.ops.list) {
      const paramsTypeName = `List${pascalCase(
        pluralize(resource.name)
      )}Params`;
      if (!paramTypes.has(paramsTypeName)) {
        lines.push(
          `export type ${paramsTypeName} = operations["${resource.ops.list}"]["parameters"]["query"];`
        );
        paramTypes.add(paramsTypeName);
      }
    }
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
