/**
 * Handler Body Builder - orchestrates building complete handler body
 */

import type { GenerationContext } from "../../core/context.js";
import type { RepositoryAnalysis } from "../../utils/repository-introspection.js";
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
  context: GenerationContext
): string {
  const domainPrefix = context.domain.name.substring(0, 2);

  // No repository - stub
  if (!repoAnalysis) {
    return `  // TODO: Implement handler (no repository found)
  throw new Error("Not implemented");`;
  }

  // CREATE on ReadRepository - error
  if (repoAnalysis.type === "read" && verb.toLowerCase() === "create") {
    return `  // ERROR: Cannot CREATE on ReadRepository
  // TODO: Change ${pascalCase(
    resource
  )}Repository to CrudRepository or remove this operation
  throw new Error("CREATE operation not supported on ReadRepository");`;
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

  switch (verbLower) {
    case "list":
      repoCall = buildListCall(method, operation);
      break;
    case "get":
      repoCall = buildGetCall(method, operation, resource);
      break;
    case "create":
      repoCall = buildCreateCall(method, operation, resource);
      break;
    case "update":
      repoCall = isUpdateNoId
        ? buildUpdateWithoutIdCall(method, operation, resource)
        : buildUpdateCall(method, operation, resource);
      break;
    case "delete":
      repoCall = buildDeleteCall(method, operation);
      break;
    default:
      repoCall = buildCustomActionCall(method, operation, resource);
      break;
  }

  // Build response envelope
  const responseEnvelope = buildResponseEnvelope(verb, resource, domainPrefix);

  return `${repoCall}\n\n${responseEnvelope}`;
}
