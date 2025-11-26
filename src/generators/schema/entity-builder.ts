/**
 * Entity Builder - generates entity content
 */

import type { OpenAPISpec } from "../../core/context.js";
import { pascalCase } from "../../utils/string.js";

/**
 * Generate entity content
 */
export function generateEntityContent(
  resource: string,
  responseSchema: string | null,
  spec: OpenAPISpec
): string {
  const schemas = spec.components?.schemas || {};
  const resourcePascal = pascalCase(resource);
  let schemaName = responseSchema || resourcePascal;

  const schemaExists = !!schemas[schemaName];

  return `import { z } from "zod";
import { schemas } from "../../../validators/openapi-schemas-gen";

/**
 * Entity: ${resourcePascal}Entity
 * Description: Represents the ${resourcePascal} domain model.
 * Source: schemas.${schemaName}
 */
export const Z${resourcePascal}EntitySchema = ${
    schemaExists ? `schemas.${schemaName}` : "z.object({}).passthrough()"
  };
export type ${resourcePascal}Entity = z.infer<typeof Z${resourcePascal}EntitySchema>;
`;
}
