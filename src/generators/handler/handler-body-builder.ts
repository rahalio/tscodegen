/**
 * Handler Body Builder - orchestrates building complete handler body
 */

import type { GenerationContext } from "../../core/context.js";
import type { RepositoryAnalysis } from "../../utils/repository-introspection.js";
import type { ParameterInfo } from "./parameter-builder.js";
import {
  buildListCall,
  buildGetCall,
  buildCreateCall,
  buildUpdateCall,
  buildUpdateWithoutIdCall,
  buildDeleteCall,
  buildCustomActionCall,
} from "./repository-call-builder.js";
import { buildResponseEnvelope } from "./response-builder.js";
import { RepositoryIntrospector } from "../../utils/repository-introspection.js";
import { pascalCase } from "../../utils/string.js";
import { buildEntityConstruction } from "./schema-entity-builder.js";

/**
 * Helper to resolve schema $ref
 */
function resolveSchemaRef(ref: string | undefined, spec: any): any {
  if (!ref || !spec) return null;
  const parts = ref.split("/");
  if (parts[0] !== "#" || parts[1] !== "components" || parts[2] !== "schemas") {
    return null;
  }
  const schemaName = parts[parts.length - 1];
  if (!schemaName) return null;
  return spec.components?.schemas?.[schemaName] || null;
}

const introspector = new RepositoryIntrospector();

/**
 * Build complete handler body with repository call and response
 */
export function buildHandlerBody(
  verb: string,
  operation: any,
  resource: string,
  repoAnalysis: RepositoryAnalysis | null,
  isUpdateNoId: boolean,
  context: GenerationContext,
  paramInfo?: ParameterInfo // Add parameter info for repository calls
): string {
  const domainName = context.domain.name;

  // No repository - special case for CREATE, stub for others
  if (!repoAnalysis) {
    // Special case: CREATE without repository - generate from schema
    if (verb.toLowerCase() === "create") {
      try {
        const entityCode = buildEntityConstruction(
          operation,
          resource,
          context,
          paramInfo // Pass paramInfo to check for input parameter
        );
        if (entityCode) {
          const responseEnvelope = buildResponseEnvelope(
            verb,
            resource,
            domainName,
            false // CREATE without repo doesn't have input param
          );
          return `${entityCode}\n\n${responseEnvelope}`;
        }
      } catch (error) {
        // Fall through to error stub if schema extraction fails
        return `  // ERROR: Cannot extract response schema
  throw new Error("Cannot generate CREATE handler without response schema");`;
      }
    }

    // Other operations without repository - stub
    return `  // TODO: Implement handler (no repository found)
  throw new Error("Not implemented");`;
  }

  // Check if operation returns 204 No Content
  const returns204 = operation?.responses?.["204"] !== undefined;
  const isNoContentOp = verb.toLowerCase() === "delete" || returns204;

  // Handle 204 No Content operations (DELETE or UPDATE that returns 204)
  if (isNoContentOp) {
    const repoCall =
      verb.toLowerCase() === "delete"
        ? buildDeleteCall(
            introspector.suggestMethodForVerb(verb, repoAnalysis) || "delete",
            operation,
            paramInfo
          )
        : buildUpdateCall(
            introspector.suggestMethodForVerb(verb, repoAnalysis) || "update",
            operation,
            resource,
            paramInfo
          );
    return `${repoCall}\n\n${buildResponseEnvelope(
      verb,
      resource,
      domainName,
      false,
      false,
      true
    )}`;
  }

  // CREATE without create capability - error
  if (verb.toLowerCase() === "create" && !repoAnalysis.hasCreate) {
    return `  // ERROR: Repository does not support CREATE
  // TODO: Add create method to ${pascalCase(
    resource
  )}Repository or remove this operation
  throw new Error("CREATE operation not supported by repository");`;
  }

  // Get repository method
  const method = introspector.suggestMethodForVerb(verb, repoAnalysis);
  if (!method) {
    return `  // TODO: No repository method found for verb: ${verb}
  throw new Error("Repository method not found");`;
  }

  // Build repository call based on verb
  const verbLower = verb.toLowerCase();
  let repoCall: string;
  let hasInputParamForResponse = false;

  // Check if handler has input parameter (for CREATE operations)
  const hasInputParam =
    paramInfo?.params.some((p) => p.includes("input:")) ?? false;

  switch (verbLower) {
    case "list": {
      const listResult = buildListCall(method, operation, paramInfo);
      repoCall = listResult.call;
      hasInputParamForResponse = listResult.hasInputParam;
      break;
    }
    case "get":
      repoCall = buildGetCall(method, operation, resource, paramInfo);
      break;
    case "create":
      repoCall = buildCreateCall(method, operation, resource, hasInputParam);
      break;
    case "update":
      repoCall = isUpdateNoId
        ? buildUpdateWithoutIdCall(method, operation, resource)
        : buildUpdateCall(method, operation, resource, paramInfo);
      break;
    case "delete":
      repoCall = buildDeleteCall(method, operation, paramInfo);
      break;
    default:
      repoCall = buildCustomActionCall(method, operation, resource);
      break;
  }

  // Check if response schema expects an array (for GET and CREATE operations that return arrays)
  let isArrayResponse = false;
  if ((verbLower === "get" || verbLower === "create") && operation?.responses) {
    const response = operation.responses["200"] || operation.responses["201"];
    if (response?.content?.["application/json"]?.schema) {
      let responseSchema = response.content["application/json"].schema;
      // Resolve $ref if needed
      if (responseSchema.$ref && context.spec) {
        responseSchema =
          resolveSchemaRef(responseSchema.$ref, context.spec) || responseSchema;
      }
      // Check if data property is an array
      if (responseSchema.allOf) {
        for (const item of responseSchema.allOf) {
          const itemSchema =
            item.$ref && context.spec
              ? resolveSchemaRef(item.$ref, context.spec) || item
              : item;
          if (itemSchema?.properties?.data?.type === "array") {
            isArrayResponse = true;
            break;
          }
        }
      } else if (responseSchema.properties?.data?.type === "array") {
        isArrayResponse = true;
      }
    }
  }

  // Build response envelope
  // Use hasInputParamForResponse from buildListCall for LIST operations
  const hasInputParamForEnvelope =
    verbLower === "list"
      ? hasInputParamForResponse
      : verbLower === "list" &&
        paramInfo?.params.some((p) => p.includes("input:"));
  const responseEnvelope = buildResponseEnvelope(
    verb,
    resource,
    domainName,
    hasInputParamForEnvelope,
    isArrayResponse,
    isNoContentOp
  );

  return `${repoCall}\n\n${responseEnvelope}`;
}
