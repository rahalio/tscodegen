/**
 * Interface Builder - builds repository interface code
 */

import type { CrudOperations, ActionOperation } from "./crud-detector.js";
import type { RepositoryTypes } from "./type-extractor.js";

/**
 * Build repository interface extends clause
 */
export function buildExtendsClause(
  crud: CrudOperations,
  actions: ActionOperation[],
  types: RepositoryTypes
): string {
  // Only extend CrudRepository if we have ALL CRUD operations (Create, Update, Delete)
  const hasFullCrud = crud.hasCreate && crud.hasUpdate && crud.hasDelete;

  if (hasFullCrud) {
    return `CrudRepository<${types.entity}, ${types.createType}, ${types.updateType}, string, ${types.listParamsType}>`;
  } else if (crud.hasList || crud.hasGet) {
    // Just read operations - use ReadRepository
    const listParam = crud.hasList ? types.listParamsType : "PaginationParams";
    return `ReadRepository<${types.entity}, string, ${listParam}>`;
  } else if (actions.length > 0) {
    return `ActionRepository<string>`;
  } else {
    return `ReadRepository<${types.entity}, string, PaginationParams>`;
  }
}

/**
 * Build type imports
 */
export function buildTypeImports(
  crud: CrudOperations,
  types: RepositoryTypes
): string {
  const typeImports = new Set([types.entity]);

  // Only import createType if it's not 'never' and not 'Record<string, never>'
  if (crud.hasCreate && types.createType !== "never" && types.createType !== "Record<string, never>") {
    typeImports.add(types.createType);
  }

  // Only import updateType if it's not 'never' and not 'Record<string, never>'
  if (crud.hasUpdate && types.updateType !== "never" && types.updateType !== "Record<string, never>") {
    typeImports.add(types.updateType);
  }

  // Only import listParamsType if it's not 'Record<string, never>' and has List operation
  if (
    crud.hasList &&
    types.listParamsType !== "Record<string, never>" &&
    types.listParamsType !== "PaginationParams"
  ) {
    typeImports.add(types.listParamsType);
  }

  return Array.from(typeImports)
    .map((t) => `  ${t}`)
    .join(",\n");
}

/**
 * Build create method if needed (when not extending CrudRepository)
 */
export function buildCreateMethod(
  crud: CrudOperations,
  entity: string,
  types: RepositoryTypes
): string {
  // Only add explicit create method if we have Create but not extending CrudRepository
  const hasFullCrud = crud.hasCreate && crud.hasUpdate && crud.hasDelete;
  if (!crud.hasCreate || hasFullCrud) return "";

  return `  /** Create ${entity} */
  create(orgId: string, data: ${types.createType}): Promise<${entity}>;`;
}

/**
 * Build update method if needed (when not extending CrudRepository)
 */
export function buildUpdateMethod(
  crud: CrudOperations,
  entity: string,
  types: RepositoryTypes
): string {
  // Only add explicit update method if we have Update but not extending CrudRepository
  const hasFullCrud = crud.hasCreate && crud.hasUpdate && crud.hasDelete;
  if (!crud.hasUpdate || hasFullCrud) return "";

  // Generate correct signature based on whether UPDATE has an ID parameter
  if (crud.hasUpdateWithId && crud.hasUpdateWithoutId) {
    // Both variants - add both methods
    return `  /** Update ${entity} (with ID) */
  update(orgId: string, id: string, data: ${types.updateType}): Promise<${entity}>;
  /** Update ${entity} (without ID - action) */
  updateWithoutId(orgId: string, data: ${types.updateType}): Promise<${entity}>;`;
  } else if (crud.hasUpdateWithoutId) {
    // UPDATE without ID only (action-like endpoint)
    return `  /** Update ${entity} */
  update(orgId: string, data: ${types.updateType}): Promise<${entity}>;`;
  } else {
    // UPDATE with ID (standard)
    return `  /** Update ${entity} */
  update(orgId: string, id: string, data: ${types.updateType}): Promise<${entity}>;`;
  }
}

/**
 * Build delete method if needed
 */
export function buildDeleteMethod(
  crud: CrudOperations,
  entity: string
): string {
  if (!crud.hasDelete) return "";

  return `  /** Delete ${entity} */
  delete(orgId: string, id: string): Promise<void>;`;
}

/**
 * Build action methods
 */
export function buildActionMethods(
  actions: ActionOperation[],
  entity: string
): string {
  if (actions.length === 0) return "";

  return actions
    .map(
      (a) =>
        `  /** ${a.verb} ${entity} */
  ${a.method}(orgId: string, id: string): Promise<${entity}>;`
    )
    .join("\n\n");
}

/**
 * Build complete repository interface
 */
export function buildRepositoryInterface(
  repoName: string,
  extendsClause: string,
  createMethod: string,
  updateMethod: string,
  deleteMethod: string,
  actionMethods: string
): string {
  const methods = [createMethod, updateMethod, deleteMethod, actionMethods]
    .filter(Boolean)
    .join("\n\n");

  return `/**
 * ${repoName} Interface
 */
export interface ${repoName} extends ${extendsClause} {
${methods ? methods + "\n" : ""}}
`;
}
