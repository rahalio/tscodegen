/**
 * Import Builder - builds import statements for repository files
 */

/**
 * Build base repository imports - only import what's actually used
 */
export function buildBaseImports(extendsClause: string): string {
  const imports = new Set<string>();

  // Determine which repository type is used
  if (extendsClause.includes("CrudRepository")) {
    imports.add("CrudRepository");
  } else if (extendsClause.includes("ActionRepository")) {
    imports.add("ActionRepository");
  } else {
    // Default to ReadRepository (most common)
    imports.add("ReadRepository");
  }

  // Only import PaginationParams if it's actually used in the extends clause
  // Check if PaginationParams appears as a type argument (not just as part of another type name)
  // Match patterns like: ReadRepository<..., PaginationParams> or <..., PaginationParams>
  if (
    extendsClause.includes("<") &&
    extendsClause.match(/[<,]\s*PaginationParams\s*[,>]/)
  ) {
    imports.add("PaginationParams");
  }

  const importsArray = Array.from(imports).sort();
  return `import type {
${importsArray.map((i) => `  ${i}`).join(",\n")},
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
export function buildImportsSection(
  typeImports: string,
  extendsClause: string
): string {
  const baseImports = buildBaseImports(extendsClause);
  const typeImportsSection = buildTypeImportsSection(typeImports);

  return `${baseImports}

${typeImportsSection}`;
}
