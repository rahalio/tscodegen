/**
 * Import Builder - generates import statements for handlers
 */

import { pascalCase } from "../../utils/string.js";

export interface ImportOptions {
  includeRepositories: boolean;
  hasRepository: boolean;
  resource: string;
  isList: boolean;
  hasRequestBody: boolean;
}

/**
 * Build import statements for handler file
 */
export function buildImports(options: ImportOptions): string {
  const imports: string[] = [
    `import type { operations } from "../../types.js";`,
  ];

  if (options.includeRepositories && options.hasRepository) {
    imports.push(
      `import type { ${pascalCase(
        options.resource
      )}Repository } from "../../repositories/index.js";`
    );
  }

  if (options.isList) {
    imports.push(
      `import type { PaginationParams } from "../../shared/types/pagination.js";`
    );
  }

  if (options.hasRequestBody || options.isList) {
    imports.push(
      `import { generateIdPrefix } from "../../../shared/helpers/id-generator.js";`
    );
  }

  return imports.filter(Boolean).join("\n");
}

/**
 * Build validation function
 */
export function buildValidationFunction(hasRequestBody: boolean): string {
  if (!hasRequestBody) {
    return "";
  }

  return `/**
 * Mapper: input → validated
 */
function mapInputToValidated(input: unknown): any {
  // Note: Request body validation is handled by service layer validators
  // Handlers accept validated input and focus on business logic
  return input;
}`;
}
