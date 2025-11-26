/**
 * Converter Generator v2 - modular orchestrator
 *
 * Generates type converter utilities for domain entities.
 * Converts between domain types (with Date objects) and API types (with ISO strings).
 *
 * Features:
 * - Extracts entity types from types.ts
 * - Validates object types from OpenAPI spec
 * - Generates camelCase converter functions
 * - Thin wrappers around ConverterPresets
 * - Skips primitives, enums, and utility types
 */

import { Generator, GenerateResult } from "../../core/generator.js";
import { GenerationContext } from "../../core/context.js";
import {
  writeFile,
  ensureDirectory,
  fileExists,
  readFile,
} from "../../utils/file.js";
import path from "path";

// Component imports
import { extractExportedTypes } from "./type-extractor.js";
import { generateConverterFile } from "./converter-builder.js";
import type { OpenAPISpec } from "./schema-validator.js";

const VERSION = "v2.1.0"; // Bumped for modular refactor

/**
 * Converter Generator Configuration
 */
export interface ConverterGeneratorConfig {
  // No additional config needed
}

/**
 * Converter Generator v2 (Modular)
 *
 * Generates type converter utilities from domain types
 */
export class ConverterGenerator extends Generator {
  readonly type = "converter" as const;
  readonly name = "Converter Generator";
  readonly version = VERSION;

  protected async validateConfig(
    _config: ConverterGeneratorConfig,
    _context: GenerationContext
  ): Promise<void> {
    // No validation needed
  }

  protected async beforeGenerate(_context: GenerationContext): Promise<void> {
    // No setup needed
  }

  protected async generateCode(
    context: GenerationContext
  ): Promise<GenerateResult> {
    const files: string[] = [];
    const warnings: string[] = [];

    // Paths
    const typesPath = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "types.ts"
    );

    const convertersDir = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "utils"
    );

    const convertersPath = path.join(
      convertersDir,
      `${context.domain.name}-converters.ts`
    );

    // Check if types.ts exists
    if (!(await fileExists(typesPath))) {
      warnings.push(`types.ts not found for ${context.domain.name}`);
      context.logger.warn(`types.ts not found, skipping converter generation`);
      return { files, warnings };
    }

    // Read types.ts content
    const typesContent = await readFile(typesPath);

    // Extract entity types (component)
    const exportedTypes = extractExportedTypes(
      typesContent,
      context.domain.name,
      context.spec as OpenAPISpec
    );

    if (exportedTypes.size === 0) {
      warnings.push(`No entities found in ${context.domain.name}`);
      context.logger.warn("No entities found, generating empty converter file");
    }

    // Ensure utils directory exists
    await ensureDirectory(convertersDir);

    // Generate converter content (component)
    const converterContent = generateConverterFile(
      context.domain.name,
      exportedTypes
    );

    // Write converter file
    await writeFile(convertersPath, converterContent);
    files.push(convertersPath);

    context.logger.success(
      `Generated converter with ${exportedTypes.size} entities: ${convertersPath}`
    );

    return {
      files,
      warnings,
    };
  }

  protected async afterGenerate(_context: GenerationContext): Promise<void> {
    // No cleanup needed
  }
}
