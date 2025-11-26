/**
 * Parameter Builder - builds handler function parameters from OpenAPI operations
 */

import { pascalCase } from "../../utils/string.js";

export interface ParameterInfo {
  params: string[];
  hasOrgScope: boolean;
  hasEntityId: boolean;
  hasRequestBody: boolean;
  hasQueryParams: boolean;
  idParamName: string | null;
}

/**
 * Resolve parameter $ref if needed
 */
function resolveParameter(param: any, spec: any): any {
  if (param.$ref) {
    const refPath = param.$ref.replace("#/", "").split("/");
    let resolved = spec;
    for (const part of refPath) {
      resolved = resolved[part];
    }
    return resolved;
  }
  return param;
}

/**
 * Build parameter list for handler function
 */
export function buildHandlerParameters(
  operation: any,
  resource: string,
  includeRepositories: boolean,
  hasRepository: boolean, // Add hasRepository parameter
  spec?: any, // Add optional spec parameter for resolving refs
  path?: string // Add path to extract path-level parameters
): ParameterInfo {
  // Merge path-level and operation-level parameters
  // Path-level parameters are defined at the path level and inherited by all operations
  const pathParams =
    path && spec?.paths?.[path]?.parameters
      ? spec.paths[path].parameters.map((p: any) => resolveParameter(p, spec))
      : [];

  const operationParams =
    operation.parameters?.map((p: any) => resolveParameter(p, spec)) || [];

  // Combine path-level and operation-level parameters (operation overrides path)
  const resolvedParams = [...pathParams, ...operationParams];

  // NOTE: orgId is ALWAYS added as first parameter (multi-tenant architecture)
  // Even if not in operation path, it's extracted from auth context by service layer

  const hasEntityId = resolvedParams.some(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  const hasRequestBody = operation.requestBody !== undefined;

  // Check if it's a list operation (has query parameters like cursor, limit)
  const hasQueryParams = resolvedParams.some((p: any) => p.in === "query");

  const idParam = resolvedParams.find(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  const params: string[] = [];

  // CRITICAL: ALWAYS add repository FIRST (Exchange pattern)
  // Repository is the foundation for all handler operations
  if (includeRepositories && hasRepository) {
    params.push(`repo: ${pascalCase(resource)}Repository`);
  }

  // Add orgId second (for org-scoped operations)
  // Even if operation doesn't have orgId in path, service layer extracts it from auth context
  params.push("orgId: string");

  // Add entity ID third (for specific entity operations)
  if (hasEntityId && idParam) {
    params.push(`${idParam.name}: string`);
  }

  // Add input parameter last if has request body OR query parameters
  if (hasRequestBody || hasQueryParams) {
    params.push("input: unknown");
  }

  return {
    params,
    hasOrgScope: true, // ALWAYS true since we always add orgId
    hasEntityId,
    hasRequestBody,
    hasQueryParams, // Add hasQueryParams to ParameterInfo
    idParamName: idParam?.name || null,
  };
}
