/**
 * Repository Call Builder - generates repository method calls
 *
 * CRITICAL: All repositories are multi-tenant and ALWAYS require orgId as first parameter.
 * Even if OpenAPI operation doesn't have orgId in path, service layer extracts it from auth context.
 */

import { camelCase, pascalCase } from "../../utils/string.js";

/**
 * Build LIST operation repository call
 * NOTE: ALWAYS passes orgId (all repositories are multi-tenant)
 */
export function buildListCall(
  method: string,
  operation: any,
  paramInfo?: { hasRequestBody: boolean; params: string[]; hasQueryParams?: boolean }
): { call: string; hasInputParam: boolean } {
  // Check if handler has an input parameter (check for "input:" or "input?:" or just "input")
  const hasInputParam =
    paramInfo?.params.some(
      (p) => p.includes("input:") || p.includes("input?:")
    ) ?? false;

  // Use hasQueryParams from paramInfo if available, otherwise check operation
  const hasQueryParams = paramInfo?.hasQueryParams ?? operation.parameters?.some(
    (p: any) => {
      // Resolve $ref if needed
      const resolved =
        p.$ref && operation.spec?.components?.parameters
          ? operation.spec.components.parameters[p.$ref.split("/").pop()]
          : p;
      return resolved?.in === "query";
    }
  ) ?? false;

  // Only use mapInputToValidated if we have an input parameter AND query params
  if (hasInputParam && hasQueryParams) {
    return {
      call: `  // 1. Validate input
  const validated = mapInputToValidated(input);

  // 2. Query params → Repository call
  // NOTE: Using generic PaginationParams - repository may have custom params type
  const paginationParams: PaginationParams = {
    cursor: (validated as any)?.cursor,
    limit: (validated as any)?.limit || 50,
  };
  const result = await repo.${method}(orgId, paginationParams as any);`,
      hasInputParam: true,
    };
  }

  // No input parameter or no query params - use empty pagination params
  return {
    call: `  // 2. Query params → Repository call
  // NOTE: No input parameter - using default pagination
  const paginationParams: PaginationParams = {
    cursor: undefined,
    limit: 50,
  };
  const result = await repo.${method}(orgId, paginationParams as any);`,
    hasInputParam: false,
  };
}

/**
 * Build GET operation repository call
 * NOTE: ALWAYS passes orgId (all repositories are multi-tenant)
 * For operations without entity ID (e.g., GET /auth/me), the entity ID should be derived from auth context
 */
export function buildGetCall(
  method: string,
  operation: any,
  resource: string,
  paramInfo?: { hasEntityId: boolean; idParamName?: string | null }
): string {
  const resourceVar = camelCase(resource);

  // Check if we have entity ID parameter info from parameter builder
  if (paramInfo && paramInfo.hasEntityId && paramInfo.idParamName) {
    // Standard: GET /resources/{id}
    return `  // 2. Validated params → Repository call
  const ${resourceVar} = await repo.${method}(orgId, ${paramInfo.idParamName});
  if (!${resourceVar}) {
    throw new Error(\`${pascalCase(
      resource
    )} with id \${${paramInfo.idParamName}} not found\`);
  }`;
  }

  // Fallback: Check operation parameters directly (for backward compatibility)
  const idParam = operation.parameters?.find(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  if (idParam) {
    // Standard: GET /resources/{id}
    return `  // 2. Validated params → Repository call
  const ${resourceVar} = await repo.${method}(orgId, ${idParam.name});
  if (!${resourceVar}) {
    throw new Error(\`${pascalCase(
      resource
    )} with id \${${idParam.name}} not found\`);
  }`;
  }

  // No entity ID parameter: operation like GET /auth/me
  // Entity ID should be derived from auth context (current user's account ID)
  // For now, we'll use orgId as fallback, but this should ideally come from auth context
  return `  // 2. Validated params → Repository call (no entity ID in path, using orgId)
  // NOTE: For operations like GET /auth/me, the entity ID should come from auth context
  // This is a temporary fallback - service layer should extract account ID from auth token
  const ${resourceVar} = await repo.${method}(orgId, orgId);
  if (!${resourceVar}) {
    throw new Error(\`${pascalCase(resource)} not found\`);
  }`;
}

/**
 * Build CREATE operation repository call
 * NOTE: ALWAYS passes orgId (all repositories are multi-tenant)
 */
export function buildCreateCall(
  method: string,
  _operation: any,
  resource: string,
  hasInputParam: boolean = false
): string {
  const resourceVar = camelCase(resource);

  // If no input parameter, pass empty object
  if (!hasInputParam) {
    return `  // 2. Domain input → Repository call (no request body)
  const ${resourceVar} = await repo.${method}(orgId, {});`;
  }

  return `  // 1. Validate input
  const validated = mapInputToValidated(input);

  // 2. Domain input → Repository call
  const ${resourceVar} = await repo.${method}(orgId, validated as any);`;
}

/**
 * Build UPDATE operation repository call
 * NOTE: ALWAYS passes orgId (all repositories are multi-tenant)
 */
export function buildUpdateCall(
  method: string,
  _operation: any,
  resource: string,
  paramInfo?: any
): string {
  // Use paramInfo.idParamName (extracted from merged path + operation params)
  const paramName = paramInfo?.idParamName || "orgId";
  const resourceVar = camelCase(resource);

  if (!paramInfo?.idParamName) {
    // Self-referential UPDATE: PATCH /orgs/{orgId} (no entity ID)
    return `  // 1. Validate input
  const validated = mapInputToValidated(input);

  // 2. Domain input → Repository call (self-referential)
  const ${resourceVar} = await repo.${method}(orgId, orgId, validated as any);`;
  }

  return `  // 1. Validate input
  const validated = mapInputToValidated(input);

  // 2. Domain input → Repository call
  const ${resourceVar} = await repo.${method}(orgId, ${paramName}, validated as any);`;
}

/**
 * Build UPDATE without ID repository call
 * NOTE: ALWAYS passes orgId (all repositories are multi-tenant)
 */
export function buildUpdateWithoutIdCall(
  method: string,
  _operation: any,
  resource: string
): string {
  const resourceVar = camelCase(resource);

  return `  // 1. Validate input
  const validated = mapInputToValidated(input);

  // 2. UPDATE operation without entity ID (e.g., refresh, rotate)
  const ${resourceVar} = await repo.${method}(orgId, validated as any);`;
}

/**
 * Build DELETE operation repository call
 * NOTE: ALWAYS passes orgId (all repositories are multi-tenant)
 */
export function buildDeleteCall(
  method: string,
  operation: any,
  paramInfo?: any
): string {
  // Try to get ID parameter from paramInfo first (merged path + operation params)
  let paramName = "id";

  if (paramInfo?.idParamName) {
    paramName = paramInfo.idParamName;
  } else {
    // Fallback to operation.parameters (may be null for path-level params)
    const idParam = operation.parameters?.find(
      (p: any) =>
        p.in === "path" &&
        p.name.toLowerCase().endsWith("id") &&
        p.name !== "orgId"
    );
    if (idParam) {
      paramName = idParam.name;
    }
  }

  return `  // 2. Delete → Repository call
  await repo.${method}(orgId, ${paramName});`;
}

/**
 * Build custom action repository call
 * NOTE: ALWAYS passes orgId (all repositories are multi-tenant)
 */
export function buildCustomActionCall(
  method: string,
  operation: any,
  resource: string
): string {
  const idParam = operation.parameters?.find(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  const resourceVar = camelCase(resource);
  const params: string[] = [];
  params.push("orgId"); // ALWAYS add orgId first
  if (idParam) params.push(idParam.name);
  params.push("validated as any");

  return `  // 1. Validate input
  const validated = mapInputToValidated(input);

  // 2. Action → Repository call
  const ${resourceVar} = await repo.${method}(${params.join(", ")});`;
}
