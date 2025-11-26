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
  const hasCrudOps = crud.hasCreate || crud.hasUpdate || crud.hasDelete;

  if (hasCrudOps) {
    return `CrudRepository<${types.entity}, ${types.createType}, ${types.updateType}, string, ${types.listParamsType}>`;
  } else if (crud.hasList || crud.hasGet) {
    return `ReadRepository<${types.entity}, string, ${types.listParamsType}>`;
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

  if (crud.hasCreate || crud.hasUpdate) {
    typeImports.add(types.createType);
    typeImports.add(types.updateType);
  }

  if (crud.hasList) {
    typeImports.add(types.listParamsType);
  }

  return Array.from(typeImports)
    .map((t) => `  ${t}`)
    .join(",\n");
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
  deleteMethod: string,
  actionMethods: string
): string {
  const methods = [deleteMethod, actionMethods].filter(Boolean).join("\n\n");

  return `/**
 * ${repoName} Interface
 */
export interface ${repoName} extends ${extendsClause} {
${methods ? methods + "\n" : ""}}
`;
}
