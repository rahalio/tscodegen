/**
 * Schema Entity Builder - generates entity construction from OpenAPI schemas
 *
 * This component handles CREATE operations without repositories by extracting
 * schema information and generating entity construction code.
 */

import type { GenerationContext } from "../../core/context.js";
import { pascalCase, camelCase } from "../../utils/string.js";

/**
 * Extract response entity schema from operation
 */
export function extractResponseEntitySchema(
  operation: any,
  spec: any,
  successStatusCode: string = "201"
): any | null {
  const responses = operation.responses;
  if (!responses) return null;

  const response = responses[successStatusCode] || responses["200"];
  if (!response) return null;

  const content = response.content?.["application/json"];
  if (!content?.schema) return null;

  let schema = content.schema;

  // Resolve $ref FIRST if needed (before checking allOf)
  if (schema.$ref) {
    schema = resolveSchemaRef(schema.$ref, spec);
  }

  // Handle allOf patterns (envelope → entity)
  if (schema?.allOf) {
    let foundDataSchema = false;
    for (const item of schema.allOf) {
      // Resolve $ref in item if needed
      const itemSchema = item.$ref ? resolveSchemaRef(item.$ref, spec) : item;

      // Check if this item has a data property (envelope pattern)
      // IMPORTANT: We want the item that has properties.data with a $ref OR inline object, not DataEnvelope itself
      if (itemSchema?.properties?.data) {
        let dataSchema = itemSchema.properties.data;

        // Handle both $ref and inline object schemas
        if (dataSchema.$ref) {
          // Resolve $ref to get the actual entity schema
          dataSchema = resolveSchemaRef(dataSchema.$ref, spec);
        } else if (
          dataSchema.type === "object" &&
          (dataSchema.properties || dataSchema.required)
        ) {
          // Inline object schema - use it directly
          // This handles cases like RegisterResponse where data is an inline object
        } else if (
          dataSchema.type === "object" &&
          !dataSchema.properties &&
          !dataSchema.required
        ) {
          // Empty object schema (no properties, no required) - use it directly
          // This handles cases like CreateEscrowDepositResponse where data is an empty object
        } else {
          // Skip DataEnvelope's data property (it's just a generic reference)
          continue;
        }

        // If resolved schema is still an allOf, merge it
        if (dataSchema?.allOf) {
          schema = mergeAllOfSchemas(dataSchema.allOf, spec);
        } else {
          schema = dataSchema;
        }
        foundDataSchema = true;
        break;
      }
    }

    // If we didn't find a data property with $ref, try merging allOf
    if (!foundDataSchema) {
      schema = mergeAllOfSchemas(schema.allOf, spec);
    }
  }

  // Handle nested allOf (e.g., Notification allOf NotificationHistory)
  if (schema?.allOf) {
    schema = mergeAllOfSchemas(schema.allOf, spec);
  }
  return schema;
}

/**
 * Extract request entity schema from operation
 */
export function extractRequestEntitySchema(
  operation: any,
  spec: any
): any | null {
  const requestBody = operation.requestBody;
  if (!requestBody) return null;

  // Handle component reference
  if (requestBody.$ref) {
    const refName = requestBody.$ref.split("/").pop();
    const requestBodyDef = spec.components?.requestBodies?.[refName];
    if (requestBodyDef) {
      const schema = requestBodyDef.content?.["application/json"]?.schema;
      return schema ? resolveSchemaRef(schema.$ref || schema, spec) : null;
    }
  }

  // Handle direct schema
  const schema = requestBody.content?.["application/json"]?.schema;
  return schema ? resolveSchemaRef(schema.$ref || schema, spec) : null;
}

/**
 * Resolve $ref to actual schema
 */
function resolveSchemaRef(ref: string | any, spec: any): any {
  if (typeof ref !== "string") return ref;

  const refPath = ref.split("/");
  const schemaName = refPath[refPath.length - 1];

  if (!schemaName || !spec.components?.schemas) {
    return null;
  }

  return spec.components.schemas[schemaName] || null;
}

/**
 * Merge allOf schemas into single schema
 */
function mergeAllOfSchemas(allOf: any[], spec: any): any {
  const merged: any = {
    properties: {},
    required: [],
  };

  for (const item of allOf) {
    const resolved = item.$ref ? resolveSchemaRef(item.$ref, spec) : item;
    if (!resolved) continue;

    if (resolved.properties) {
      merged.properties = { ...merged.properties, ...resolved.properties };
    }
    if (resolved.required) {
      merged.required = [...merged.required, ...resolved.required];
    }
  }

  return merged;
}

/**
 * Extract ID pattern from entity schema
 */
export function extractIdPattern(
  entitySchema: any,
  spec: any,
  resource: string,
  domainPrefix: string
): { prefix: string; pattern: string } {
  const idProp = entitySchema?.properties?.id;
  if (!idProp) {
    return {
      prefix: `${domainPrefix}-${resource.substring(0, 3).toLowerCase()}_`,
      pattern: "ulid",
    };
  }

  // Resolve id schema if it's a $ref
  const idSchema = idProp.$ref ? resolveSchemaRef(idProp.$ref, spec) : idProp;

  // Extract pattern (e.g., "^no-evt_[0-9A-HJKMNPQRSTVWXYZ]{26}$")
  if (idSchema?.pattern) {
    const match = idSchema.pattern.match(/^\^?([a-z]+-[a-z]+_)/);
    if (match) {
      return {
        prefix: match[1],
        pattern: "ulid",
      };
    }
  }

  // Fallback to example if available
  if (idSchema?.example) {
    const match = idSchema.example.match(/^([a-z]+-[a-z]+_)/);
    if (match) {
      return {
        prefix: match[1],
        pattern: "ulid",
      };
    }
  }

  // Default fallback
  return {
    prefix: `${domainPrefix}-${resource.substring(0, 3).toLowerCase()}_`,
    pattern: "ulid",
  };
}

/**
 * Map request fields to response fields
 */
export function mapRequestToResponseFields(
  requestSchema: any,
  responseSchema: any
): string[] {
  const requestProps = requestSchema?.properties || {};
  const responseProps = responseSchema?.properties || {};

  const mappings: string[] = [];

  // Auto-generated fields to skip
  const skipFields = new Set([
    "id",
    "orgId",
    "createdAt",
    "updatedAt",
    "deletedAt",
    "createdBy",
    "updatedBy",
    "status",
  ]);

  for (const [fieldName, _fieldSchema] of Object.entries(requestProps)) {
    // Skip auto-generated fields
    if (skipFields.has(fieldName)) continue;

    // Skip fields ending with "At" (timestamps)
    if (fieldName.endsWith("At")) continue;

    // Only map if field exists in response
    if (responseProps[fieldName]) {
      mappings.push(`    ${fieldName}: validated.${fieldName}`);
    }
  }

  return mappings;
}

/**
 * Extract all required properties from response schema
 */
function extractRequiredProperties(
  schema: any,
  spec: any
): Array<{
  name: string;
  schema: any;
  type: string;
}> {
  const required: Array<{ name: string; schema: any; type: string }> = [];

  if (!schema) return required;

  // Resolve $ref if needed
  let resolvedSchema = schema;
  if (schema.$ref) {
    resolvedSchema = resolveSchemaRef(schema.$ref, spec);
  }

  // Handle allOf - merge required properties
  if (resolvedSchema?.allOf) {
    for (const item of resolvedSchema.allOf) {
      const itemSchema = item.$ref ? resolveSchemaRef(item.$ref, spec) : item;
      if (itemSchema?.required) {
        for (const reqName of itemSchema.required) {
          if (itemSchema.properties?.[reqName]) {
            const propSchema = itemSchema.properties[reqName];
            // Resolve $ref to get actual type
            let resolvedPropSchema = propSchema;
            if (propSchema.$ref) {
              resolvedPropSchema =
                resolveSchemaRef(propSchema.$ref, spec) || propSchema;
            }
            const propType =
              resolvedPropSchema.type || propSchema.type || "unknown";
            required.push({
              name: reqName,
              schema: resolvedPropSchema,
              type: propType,
            });
          }
        }
      }
      // Also check properties directly
      if (itemSchema?.properties) {
        for (const [propName, propValue] of Object.entries(
          itemSchema.properties
        )) {
          const propSchema = propValue as any;
          // Only add if it's required
          if (itemSchema.required?.includes(propName)) {
            // Resolve $ref to get actual type
            let resolvedPropSchema = propSchema;
            if (propSchema.$ref) {
              resolvedPropSchema =
                resolveSchemaRef(propSchema.$ref, spec) || propSchema;
            }
            const resolvedPropType =
              resolvedPropSchema.type || propSchema.type || "unknown";
            required.push({
              name: propName,
              schema: resolvedPropSchema,
              type: resolvedPropType,
            });
          }
        }
      }
    }
  }

  // Direct required properties (for schemas without allOf)
  // This handles simple schemas like OperationSuccessResponse
  if (resolvedSchema?.required && Array.isArray(resolvedSchema.required)) {
    for (const reqName of resolvedSchema.required) {
      if (resolvedSchema.properties?.[reqName]) {
        const propSchema = resolvedSchema.properties[reqName];
        // Resolve $ref to get actual type
        let resolvedPropSchema = propSchema;
        if (propSchema.$ref) {
          resolvedPropSchema =
            resolveSchemaRef(propSchema.$ref, spec) || propSchema;
        }
        const propType =
          resolvedPropSchema.type || propSchema.type || "unknown";
        required.push({
          name: reqName,
          schema: resolvedPropSchema,
          type: propType,
        });
      }
    }
  }

  // If no required properties found yet, check if schema has properties
  // and mark them as required if they're not optional
  if (required.length === 0 && resolvedSchema?.properties) {
    for (const [propName, propValue] of Object.entries(
      resolvedSchema.properties
    )) {
      const propSchema = propValue as any;
      // Only add if it's explicitly required or has no default/example (likely required)
      if (
        resolvedSchema.required?.includes(propName) ||
        (!propSchema.default && !propSchema.example && propSchema.type)
      ) {
        // Resolve $ref to get actual type
        let resolvedPropSchema = propSchema;
        if (propSchema.$ref) {
          resolvedPropSchema =
            resolveSchemaRef(propSchema.$ref, spec) || propSchema;
        }
        const propType =
          resolvedPropSchema.type || propSchema.type || "unknown";
        required.push({
          name: propName,
          schema: resolvedPropSchema,
          type: propType,
        });
      }
    }
  }

  return required;
}

/**
 * Generate required field assignments
 */
function generateRequiredFields(
  requiredProps: Array<{ name: string; schema: any; type: string }>,
  fieldMappings: string[],
  defaultValues: string[]
): string[] {
  const fields: string[] = [];
  const mappedFields = new Set(
    fieldMappings.map((m) => m.match(/^\s*(\w+):/)?.[1]).filter(Boolean)
  );
  const defaultFields = new Set(
    defaultValues.map((d) => d.match(/^\s*(\w+):/)?.[1]).filter(Boolean)
  );

  // Skip fields that are already mapped or have defaults
  const skipFields = new Set([
    "id",
    "orgId",
    "createdAt",
    "updatedAt",
    ...mappedFields,
    ...defaultFields,
  ]);

  for (const prop of requiredProps) {
    if (skipFields.has(prop.name)) continue;

    // Generate appropriate value based on type
    let value: string;
    switch (prop.type) {
      case "boolean":
        // Check if schema has example or default
        value =
          prop.schema?.example !== undefined
            ? String(prop.schema.example)
            : prop.schema?.default !== undefined
            ? String(prop.schema.default)
            : "true"; // Default to true for boolean
        break;
      case "string":
        // Check for enum values
        if (prop.schema?.enum && prop.schema.enum.length > 0) {
          value = `"${prop.schema.enum[0]}"`;
        } else if (prop.schema?.example !== undefined) {
          value = `"${prop.schema.example}"`;
        } else if (prop.schema?.default !== undefined) {
          value = `"${prop.schema.default}"`;
        } else {
          value = `""`; // Empty string fallback
        }
        break;
      case "number":
      case "integer":
        value =
          prop.schema?.example !== undefined
            ? String(prop.schema.example)
            : prop.schema?.default !== undefined
            ? String(prop.schema.default)
            : "0";
        break;
      case "array":
        value = "[]";
        break;
      case "object":
        // Check if it's actually a string $ref that was resolved
        if (prop.schema?.type === "string" || prop.schema?.pattern) {
          // It's a string type, generate empty string or example
          if (prop.schema?.example !== undefined) {
            value = `"${prop.schema.example}"`;
          } else {
            value = `""`; // Empty string for string types
          }
        } else {
          value = "{}";
        }
        break;
      default:
        // Try to infer from example or default
        if (prop.schema?.example !== undefined) {
          value = JSON.stringify(prop.schema.example);
        } else if (prop.schema?.default !== undefined) {
          value = JSON.stringify(prop.schema.default);
        } else {
          value = "null"; // Fallback
        }
    }

    fields.push(`    ${prop.name}: ${value}`);
  }

  return fields;
}

/**
 * Infer default values for response-only fields
 */
export function inferDefaultValues(
  responseSchema: any,
  requestSchema: any,
  spec: any,
  hasInputParam: boolean = false
): string[] {
  const responseProps = responseSchema?.properties || {};
  const requestProps = requestSchema?.properties || {};
  const defaults: string[] = [];

  // Auto-generated fields to skip
  const skipFields = new Set([
    "id",
    "orgId",
    "createdAt",
    "updatedAt",
    "deletedAt",
    "createdBy",
    "updatedBy",
  ]);

  for (const [fieldName, fieldSchema] of Object.entries(responseProps)) {
    // Skip if field exists in request
    if (requestProps[fieldName]) continue;

    // Skip auto-generated fields
    if (skipFields.has(fieldName)) continue;

    // Skip timestamps
    if (fieldName.endsWith("At")) continue;

    const schema: any = fieldSchema;

    // Resolve $ref if needed
    const resolvedSchema = schema.$ref
      ? resolveSchemaRef(schema.$ref, spec)
      : schema;

    // Handle enum fields
    if (resolvedSchema?.enum) {
      const firstValue = resolvedSchema.enum[0];
      if (firstValue !== undefined) {
        defaults.push(`    ${fieldName}: "${firstValue}" as const`);
        continue;
      }
    }

    // Handle optional object fields
    if (resolvedSchema?.type === "object" && !resolvedSchema.required) {
      if (hasInputParam) {
        defaults.push(`    ${fieldName}: validated.${fieldName} || {}`);
      } else {
        defaults.push(`    ${fieldName}: {}`);
      }
      continue;
    }
  }

  return defaults;
}

/**
 * Generate entity construction code for CREATE without repository
 */
export function buildEntityConstruction(
  operation: any,
  resource: string,
  context: GenerationContext,
  paramInfo?: { params: string[] }
): string {
  const spec = context.spec;
  if (!spec) {
    throw new Error("Cannot generate CREATE handler without OpenAPI spec");
  }

  // Extract schemas
  const responseSchema = extractResponseEntitySchema(operation, spec);
  const requestSchema = extractRequestEntitySchema(operation, spec);

  if (!responseSchema) {
    throw new Error("Cannot extract response schema for CREATE handler");
  }

  // Debug: Ensure responseSchema is resolved (handle case where it's still a $ref)
  let finalResponseSchema = responseSchema;
  if (responseSchema.$ref) {
    finalResponseSchema =
      resolveSchemaRef(responseSchema.$ref, spec) || responseSchema;
  }

  // Extract ID pattern (use finalResponseSchema)
  const domainPrefix = context.domain.name.substring(0, 2);
  const { prefix: idPrefix } = extractIdPattern(
    finalResponseSchema,
    spec,
    resource,
    domainPrefix
  );

  // Map fields from request to response (use finalResponseSchema)
  const fieldMappings = requestSchema
    ? mapRequestToResponseFields(requestSchema, finalResponseSchema)
    : [];

  // Infer default values for response-only fields (use finalResponseSchema)
  // Only generate defaults that reference validated if we have an input parameter
  const hasInputParam =
    paramInfo?.params.some((p) => p.includes("input:")) ?? false;
  const defaultValues = inferDefaultValues(
    finalResponseSchema,
    requestSchema,
    spec,
    hasInputParam // Pass flag to control validated references
  );

  // Extract ALL required properties from response schema
  // Use finalResponseSchema (resolved) instead of responseSchema
  let requiredProps = extractRequiredProperties(finalResponseSchema, spec);

  // Fallback: If extractRequiredProperties didn't find anything, try direct extraction
  // This handles cases where the schema structure is simple (no allOf)
  // Also handle the case where responseSchema might be a resolved $ref that wasn't processed correctly
  if (requiredProps.length === 0) {
    // Check if finalResponseSchema has required properties directly
    if (
      finalResponseSchema?.required &&
      Array.isArray(finalResponseSchema.required)
    ) {
      for (const reqName of finalResponseSchema.required) {
        // Skip if already in fieldMappings or defaultValues
        const alreadyMapped = fieldMappings.some((m) =>
          m.includes(`${reqName}:`)
        );
        const alreadyDefaulted = defaultValues.some((d) =>
          d.includes(`${reqName}:`)
        );
        if (alreadyMapped || alreadyDefaulted) continue;

        if (finalResponseSchema.properties?.[reqName]) {
          const propSchema = finalResponseSchema.properties[reqName];
          // Resolve $ref to get actual type
          let resolvedPropSchema = propSchema;
          if (propSchema.$ref) {
            resolvedPropSchema =
              resolveSchemaRef(propSchema.$ref, spec) || propSchema;
          }
          const propType =
            resolvedPropSchema.type || propSchema.type || "unknown";
          requiredProps.push({
            name: reqName,
            schema: resolvedPropSchema,
            type: propType,
          });
        }
      }
    }
  }

  const requiredFields = generateRequiredFields(
    requiredProps,
    fieldMappings,
    defaultValues
  );

  // Check if schema is an empty object (no properties, no required fields)
  const isEmptyObject =
    !finalResponseSchema.properties ||
    (Object.keys(finalResponseSchema.properties).length === 0 &&
      (!finalResponseSchema.required ||
        finalResponseSchema.required.length === 0));

  // If empty object schema, just return empty object
  if (
    isEmptyObject &&
    requiredFields.length === 0 &&
    fieldMappings.length === 0 &&
    defaultValues.length === 0
  ) {
    const resourceVar = camelCase(resource);
    return `  // 1. Construct ${pascalCase(
      resource
    )} entity (empty object schema)
  const ${resourceVar} = {};`;
  }

  // Generate entity construction
  const resourceVar = camelCase(resource);
  const resourcePascal = pascalCase(resource);

  const lines: string[] = [];

  // 0. Validate input if there are field mappings or default values that reference validated
  // Also check if handler has input parameter
  const handlerHasInputParam =
    paramInfo?.params.some((p) => p.includes("input:")) ?? false;
  const needsValidation =
    handlerHasInputParam &&
    (fieldMappings.length > 0 ||
      defaultValues.some((d) => d.includes("validated.")) ||
      requiredFields.some((f: string) => f.includes("validated.")));
  if (needsValidation) {
    lines.push(
      `  // 1. Validate input`,
      `  const validated = mapInputToValidated(input);`,
      ``
    );
  }

  // 1. Generate ID (only if response schema has id property)
  const hasIdProperty = finalResponseSchema?.properties?.id !== undefined;
  const stepNum = needsValidation ? 2 : 1;
  if (hasIdProperty) {
    lines.push(
      `  // ${stepNum}. Generate ${resourcePascal} ID`,
      `  const ${resourceVar}Id = \`${idPrefix}\${ulid()}\`;`,
      ``
    );
  }

  // 2. Construct entity
  const constructStep = needsValidation
    ? hasIdProperty
      ? 3
      : 2
    : hasIdProperty
    ? 2
    : 1;
  lines.push(
    `  // ${constructStep}. Construct ${resourcePascal} entity`,
    `  const ${resourceVar} = {`
  );

  // Add ID if schema has it
  if (hasIdProperty) {
    lines.push(`    id: ${resourceVar}Id,`);
  }

  // Add orgId if schema has it
  if (finalResponseSchema?.properties?.orgId !== undefined) {
    lines.push(`    orgId,`);
  }

  // Add required fields (these are critical - must be present)
  if (requiredFields.length > 0) {
    lines.push(``, `    // Required fields`);
    lines.push(...requiredFields.map((f: string) => `${f},`));
  }

  // Add field mappings from request
  if (fieldMappings.length > 0) {
    lines.push(``, `    // Fields from request`);
    lines.push(...fieldMappings.map((m) => `${m},`));
  }

  // Add default values
  if (defaultValues.length > 0) {
    lines.push(``, `    // Default values`);
    lines.push(...defaultValues.map((d) => `${d},`));
  }

  // Add timestamps if schema has them
  if (finalResponseSchema?.properties?.createdAt !== undefined) {
    lines.push(
      ``,
      `    // Timestamps`,
      `    createdAt: new Date().toISOString(),`
    );
    if (finalResponseSchema?.properties?.updatedAt !== undefined) {
      lines.push(`    updatedAt: new Date().toISOString()`);
    }
  }

  lines.push(`  };`);

  return lines.join("\n");
}
