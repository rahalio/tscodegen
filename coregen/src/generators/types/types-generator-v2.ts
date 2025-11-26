/**
 * Types Generator v2 - Modular Architecture
 *
 * Generates domain-specific TypeScript type exports from OpenAPI-generated types.
 *
 * Components:
 * - schema-extractor.ts: Extract schemas from ts-morph
 * - resource-detector.ts: Detect CRUD resources
 * - response-detector.ts: Detect response codes
 * - source-builder.ts: Build domain type source
 */

import { Generator, GenerateResult } from "../../core/generator.js";
import { GenerationContext } from "../../core/context.js";
import { writeFile, fileExists } from "../../utils/file.js";
import { Project } from "ts-morph";
import path from "path";

// Import modular components
import { findOperationsInterface, getSchemaNames } from "./schema-extractor.js";
import { inferCrudResources } from "./resource-detector.js";
import { buildDomainTypesSource } from "./source-builder.js";

const VERSION = "v2.0.0";

/**
 * Types Generator Configuration
 */
export interface TypesGeneratorConfig {
  // No additional config needed
}

/**
 * Types Generator v2 - Modular Architecture
 */
export class TypesGenerator extends Generator {
  readonly type = "types" as const;
  readonly name = "Types Generator (Modular v2)";
  readonly version = VERSION;

  protected async validateConfig(
    _config: TypesGeneratorConfig,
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

    // Paths
    const generatedTypesPath = path.join(
      context.config.paths.coreOutputDir,
      "shared",
      "types",
      "generated-types",
      `${context.domain.name}.types.ts`
    );

    const outputTypesPath = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "types.ts"
    );

    // Check if generated types exist
    if (!(await fileExists(generatedTypesPath))) {
      context.logger.error(
        `Generated types file not found: ${generatedTypesPath}`
      );
      throw new Error(
        `Cannot generate domain types without OpenAPI-generated types file`
      );
    }

    context.logger.debug(`Reading generated types: ${generatedTypesPath}`);

    // Parse with ts-morph
    const project = new Project({
      tsConfigFilePath: undefined,
      skipAddingFilesFromTsConfig: true,
    });

    project.addSourceFileAtPath(generatedTypesPath);

    // Extract schema and operation information using modular components
    const operationsIface = findOperationsInterface(project);
    const schemas = getSchemaNames(project);
    const resources = inferCrudResources(operationsIface);

    context.logger.debug(
      `Found ${resources.length} CRUD resources, ${schemas.length} total schemas`
    );

    // Generate domain types source using modular component
    const relativeImportPath = `../shared/types/generated-types/${context.domain.name}.types`;
    const source = buildDomainTypesSource(
      context.domain.name,
      relativeImportPath,
      schemas,
      resources,
      operationsIface
    );

    // Write output
    await writeFile(outputTypesPath, source);
    files.push(outputTypesPath);

    context.logger.success(
      `Generated ${files.length} file for ${context.domain.name}`
    );

    return {
      files,
      warnings: [],
    };
  }

  protected async afterGenerate(_context: GenerationContext): Promise<void> {
    // No cleanup needed
  }
}
