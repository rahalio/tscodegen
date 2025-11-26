/**
 * Repository Call Builder - generates repository method calls
 */

import { camelCase, pascalCase } from "../../utils/string.js";

/**
 * Build LIST operation repository call
 */
export function buildListCall(method: string, operation: any): string {
  const hasOrgId = operation.parameters?.some(
    (p: any) => p.name === "orgId" && p.in === "path"
  );

  return `  // 2. Query params → Repository call
  const paginationParams: PaginationParams = {
    cursor: (validated as any)?.cursor,
    limit: (validated as any)?.limit || 50,
  };
  const result = await repo.${method}(${
    hasOrgId ? "orgId, " : ""
  }paginationParams);`;
}

/**
 * Build GET operation repository call
 */
export function buildGetCall(
  method: string,
  operation: any,
  resource: string
): string {
  const hasOrgId = operation.parameters?.some(
    (p: any) => p.name === "orgId" && p.in === "path"
  );

  const idParam = operation.parameters?.find(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  const paramName = idParam ? idParam.name : "orgId";
  const resourceVar = camelCase(resource);

  if (!idParam && hasOrgId) {
    // Self-referential: GET /orgs/{orgId}
    return `  // 2. Validated params → Repository call (self-referential)
  const ${resourceVar} = await repo.${method}(orgId, orgId);
  if (!${resourceVar}) {
    throw new Error(\`${pascalCase(resource)} not found\`);
  }`;
  }

  // Standard: GET /resources/{id}
  return `  // 2. Validated params → Repository call
  const ${resourceVar} = await repo.${method}(${
    hasOrgId ? "orgId, " : ""
  }${paramName});
  if (!${resourceVar}) {
    throw new Error(\`${pascalCase(
      resource
    )} with id \${${paramName}} not found\`);
  }`;
}

/**
 * Build CREATE operation repository call
 */
export function buildCreateCall(
  method: string,
  operation: any,
  resource: string
): string {
  const hasOrgId = operation.parameters?.some(
    (p: any) => p.name === "orgId" && p.in === "path"
  );

  const resourceVar = camelCase(resource);

  return `  // 2. Domain input → Repository call
  const ${resourceVar} = await repo.${method}(${
    hasOrgId ? "orgId, " : ""
  }validated as any);`;
}

/**
 * Build UPDATE operation repository call
 */
export function buildUpdateCall(
  method: string,
  operation: any,
  resource: string
): string {
  const hasOrgId = operation.parameters?.some(
    (p: any) => p.name === "orgId" && p.in === "path"
  );

  const idParam = operation.parameters?.find(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  const paramName = idParam ? idParam.name : "orgId";
  const resourceVar = camelCase(resource);

  if (!idParam && hasOrgId) {
    // Self-referential UPDATE: PATCH /orgs/{orgId}
    return `  // 2. Domain input → Repository call (self-referential)
  const ${resourceVar} = await repo.${method}(orgId, orgId, validated as any);`;
  }

  return `  // 2. Domain input → Repository call
  const ${resourceVar} = await repo.${method}(${
    hasOrgId ? "orgId, " : ""
  }${paramName}, validated as any);`;
}

/**
 * Build UPDATE without ID repository call
 */
export function buildUpdateWithoutIdCall(
  method: string,
  operation: any,
  resource: string
): string {
  const hasOrgId = operation.parameters?.some(
    (p: any) => p.name === "orgId" && p.in === "path"
  );

  const resourceVar = camelCase(resource);

  return `  // 2. UPDATE operation without entity ID (e.g., refresh, rotate)
  const ${resourceVar} = await repo.${method}(${
    hasOrgId ? "orgId, " : ""
  }validated as any);`;
}

/**
 * Build DELETE operation repository call
 */
export function buildDeleteCall(method: string, operation: any): string {
  const hasOrgId = operation.parameters?.some(
    (p: any) => p.name === "orgId" && p.in === "path"
  );

  const idParam = operation.parameters?.find(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  const paramName = idParam ? idParam.name : "id";

  return `  // 2. Delete → Repository call
  await repo.${method}(${hasOrgId ? "orgId, " : ""}${paramName});`;
}

/**
 * Build custom action repository call
 */
export function buildCustomActionCall(
  method: string,
  operation: any,
  resource: string
): string {
  const hasOrgId = operation.parameters?.some(
    (p: any) => p.name === "orgId" && p.in === "path"
  );

  const idParam = operation.parameters?.find(
    (p: any) =>
      p.in === "path" &&
      p.name.toLowerCase().endsWith("id") &&
      p.name !== "orgId"
  );

  const resourceVar = camelCase(resource);
  const params: string[] = [];
  if (hasOrgId) params.push("orgId");
  if (idParam) params.push(idParam.name);
  params.push("validated as any");

  return `  // 2. Action → Repository call
  const ${resourceVar} = await repo.${method}(${params.join(", ")});`;
}
