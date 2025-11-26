/**
 * Parameter Builder - builds handler function parameters from OpenAPI operations
 */

import { pascalCase } from "../../utils/string.js";

export interface ParameterInfo {
  params: string[];
  hasOrgScope: boolean;
  hasEntityId: boolean;
  hasRequestBody: boolean;
  idParamName: string | null;
}

/**
 * Build parameter list for handler function
 */
export function buildHandlerParameters(
  operation: any,
  resource: string,
  includeRepositories: boolean
): ParameterInfo {
  const hasOrgScope = operation.parameters?.some(
    (p: any) => p.name === "orgId" && p.in === "path"
  );

  const hasEntityId = operation.parameters?.some(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  const hasRequestBody = operation.requestBody !== undefined;

  const idParam = operation.parameters?.find(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  const params: string[] = [];

  if (includeRepositories) {
    params.push(`repo: ${pascalCase(resource)}Repository`);
  }

  if (hasOrgScope) {
    params.push("orgId: string");
  }

  if (hasEntityId && idParam) {
    params.push(`${idParam.name}: string`);
  }

  if (hasRequestBody) {
    params.push("input: unknown");
  }

  return {
    params,
    hasOrgScope,
    hasEntityId,
    hasRequestBody,
    idParamName: idParam?.name || null,
  };
}
