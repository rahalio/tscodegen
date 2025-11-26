/**
 * Import Builder - builds import statements for repository files
 */

/**
 * Build base repository imports
 */
export function buildBaseImports(): string {
  return `import type {
  ReadRepository,
  CrudRepository,
  ActionRepository,
  PaginationParams,
} from "../../shared/repositories/_base-repository.js";`;
}

/**
 * Build type imports
 */
export function buildTypeImportsSection(typeImports: string): string {
  return `import type {
${typeImports}
} from "../types.js";`;
}

/**
 * Build complete imports section
 */
export function buildImportsSection(typeImports: string): string {
  const baseImports = buildBaseImports();
  const typeImportsSection = buildTypeImportsSection(typeImports);

  return `${baseImports}

${typeImportsSection}`;
}
