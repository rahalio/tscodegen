/**
 * Schema Code Generator - generates Zod schema code from OpenAPI schemas
 */

import type { Schema } from "../../core/context.js";

/**
 * Generate Zod schema code from OpenAPI schema
 */
export function generateSchemaCode(
  schema: Schema,
  schemas: Record<string, Schema>
): string {
  if (!schema) return "z.any()";

  if ("$ref" in schema && schema.$ref) {
    const refName = schema.$ref.split("/").pop();
    return `schemas.${refName}`;
  }

  if ("type" in schema) {
    if (schema.type === "string") {
      if ("enum" in schema && schema.enum) {
        const enumVals = schema.enum.map((v) => `"${v}"`).join(", ");
        return `z.enum([${enumVals}])`;
      }
      return "z.string()";
    }

    if (schema.type === "number") {
      let code = "z.number()";
      if ("minimum" in schema && schema.minimum !== undefined)
        code += `.gte(${schema.minimum})`;
      if ("maximum" in schema && schema.maximum !== undefined)
        code += `.lte(${schema.maximum})`;
      return code;
    }

    if (schema.type === "integer") {
      let code = "z.number().int()";
      if ("minimum" in schema && schema.minimum !== undefined)
        code += `.gte(${schema.minimum})`;
      if ("maximum" in schema && schema.maximum !== undefined)
        code += `.lte(${schema.maximum})`;
      return code;
    }

    if (schema.type === "boolean") {
      return "z.boolean()";
    }

    if (schema.type === "array" && "items" in schema && schema.items) {
      return `z.array(${generateSchemaCode(schema.items, schemas)})`;
    }
  }

  return "z.any()";
}
