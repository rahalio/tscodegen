/**
 * DTO Builder - generates DTO content for request/query/path parameters
 */

import type { OpenAPISpec, Schema } from "../../core/context.js";
import {
  pascalCase,
  kebabCase,
  pluralizeResourceName,
} from "../../utils/string.js";
import { generateSchemaCode } from "./schema-code-generator.js";
import type { OperationInfo, ParamInfo } from "./operation-introspector.js";
import { singularizeResource } from "./operation-introspector.js";

/**
 * Generate DTO filename
 * For LIST operations, uses plural resource name; for others uses singular
 */
export function generateDtoFilename(
  verb: string,
  resource: string,
  operationId: string
): string {
  const verbKebab = kebabCase(verb);
  // For LIST operations, use pluralized resource name
  // Otherwise use singular (already singularized in caller)
  const resourceToUse =
    verb.toLowerCase() === "list" ? pluralizeResourceName(resource) : resource;
  const resourceKebab = kebabCase(resourceToUse);
  const verbLower = verb.toLowerCase().replace(/-/g, "");
  const resourceLower = resource.toLowerCase();
  const opLower = operationId.toLowerCase();

  let suffix = "";

  if (opLower.startsWith(verbLower + resourceLower)) {
    const remaining = operationId.substring(
      verbLower.length + resourceLower.length
    );
    if (remaining) {
      suffix = `.${kebabCase(remaining)}`;
    }
  }

  return `${verbKebab}-${resourceKebab}${suffix}.dto.ts`;
}

/**
 * Generate DTO content
 */
export function generateDtoContent(
  op: OperationInfo,
  spec: OpenAPISpec
): string {
  const schemas = spec.components?.schemas || {};
  const resourceSingular = singularizeResource(op.resource);
  const resourcePascal = pascalCase(resourceSingular);
  const verbPascal = pascalCase(op.verb);
  const route = `${op.method} ${op.path}`;

  // Request body DTO
  if (op.requestSchema) {
    const schemaExists = !!schemas[op.requestSchema];
    return `import { z } from "zod";
import { schemas } from "../../../validators/openapi-schemas-gen";

/**
 * DTO: ${verbPascal}${resourcePascal}Request
 * Direction: Request Body → Handler → Domain
 * Route: ${route}
 * OpenAPI Source: schemas.${op.requestSchema}
 */
export const Z${verbPascal}${resourcePascal}RequestSchema = ${
      schemaExists
        ? `schemas.${op.requestSchema}`
        : "z.object({}).passthrough()"
    };
export type ${verbPascal}${resourcePascal}Request = z.infer<typeof Z${verbPascal}${resourcePascal}RequestSchema>;
`;
  }

  // Path parameter DTO
  if (Object.keys(op.pathParams).length > 0) {
    return generatePathParamDto(
      verbPascal,
      resourcePascal,
      op.pathParams,
      route,
      schemas
    );
  }

  // Query parameter DTO
  if (Object.keys(op.queryParams).length > 0) {
    return generateQueryParamDto(
      verbPascal,
      resourcePascal,
      op.queryParams,
      route,
      schemas
    );
  }

  // No params
  return `import { z } from "zod";

/**
 * DTO: ${verbPascal}${resourcePascal}
 * Direction: No parameters
 * Route: ${route}
 */
export const Z${verbPascal}${resourcePascal}Schema = z.object({});
export type ${verbPascal}${resourcePascal} = z.infer<typeof Z${verbPascal}${resourcePascal}Schema>;
`;
}

/**
 * Generate path parameter DTO
 */
function generatePathParamDto(
  verbPascal: string,
  resourcePascal: string,
  pathParams: Record<string, ParamInfo>,
  route: string,
  schemas: Record<string, Schema>
): string {
  const paramEntries = Object.entries(pathParams)
    .map(([name, { schema, required }]) => {
      const schemaCode = generateSchemaCode(schema, schemas);
      const optional = required ? "" : ".optional()";
      return `  ${name}: ${schemaCode}${optional},`;
    })
    .join("\n");

  return `import { z } from "zod";
import { schemas } from "../../../validators/openapi-schemas-gen";

/**
 * DTO: ${verbPascal}${resourcePascal}Path
 * Direction: Path Parameters → Handler → Domain
 * Route: ${route}
 */
export const Z${verbPascal}${resourcePascal}PathSchema = z.object({
${paramEntries}
});

export type ${verbPascal}${resourcePascal}Path = z.infer<typeof Z${verbPascal}${resourcePascal}PathSchema>;
`;
}

/**
 * Generate query parameter DTO
 */
function generateQueryParamDto(
  verbPascal: string,
  resourcePascal: string,
  queryParams: Record<string, ParamInfo>,
  route: string,
  schemas: Record<string, Schema>
): string {
  const paramEntries = Object.entries(queryParams)
    .map(([name, { schema, required }]) => {
      const schemaCode = generateSchemaCode(schema, schemas);
      const optional = required ? "" : ".optional()";
      return `  ${name}: ${schemaCode}${optional},`;
    })
    .join("\n");

  return `import { z } from "zod";
import { schemas } from "../../../validators/openapi-schemas-gen";

/**
 * DTO: ${verbPascal}${resourcePascal}Params
 * Direction: Query Parameters → Handler → Domain
 * Route: ${route}
 */
export const Z${verbPascal}${resourcePascal}ParamsSchema = z.object({
${paramEntries}
});

export type ${verbPascal}${resourcePascal}Params = z.infer<typeof Z${verbPascal}${resourcePascal}ParamsSchema>;
`;
}
