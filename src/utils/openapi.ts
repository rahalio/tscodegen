/**
 * OpenAPI utilities
 */

import { readJsonFile } from "./file.js";
import type { OpenAPISpec } from "../core/context.js";
import { SpecParseError } from "../core/errors.js";

/**
 * Load OpenAPI spec from JSON file
 */
export async function loadSpec(filePath: string): Promise<OpenAPISpec> {
  try {
    const spec = await readJsonFile<OpenAPISpec>(filePath);

    // Basic validation
    if (!spec.openapi && !(spec as any).swagger) {
      throw new SpecParseError(
        "Invalid OpenAPI spec: missing 'openapi' or 'swagger' field",
        filePath
      );
    }

    if (!spec.info) {
      throw new SpecParseError(
        "Invalid OpenAPI spec: missing 'info' field",
        filePath
      );
    }

    return spec;
  } catch (error) {
    if (error instanceof SpecParseError) {
      throw error;
    }
    throw new SpecParseError(
      `Failed to parse OpenAPI spec: ${
        error instanceof Error ? error.message : String(error)
      }`,
      filePath,
      error instanceof Error ? error : undefined
    );
  }
}
