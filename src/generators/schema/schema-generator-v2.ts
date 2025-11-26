/**
 * Schema Generator v2 - modular orchestrator for Zod schema generation
 */

import path from "path";
import { Generator, type GenerateResult } from "../../core/generator.js";
import type { GenerationContext } from "../../core/context.js";
import type { GeneratorType } from "../../core/config.js";
import {
  writeFile,
  ensureDirectory,
  cleanDirectory,
  readDirectory,
} from "../../utils/file.js";
import { kebabCase } from "../../utils/string.js";

// Component imports
import {
  introspectOpenAPI,
  singularizeResource,
} from "./operation-introspector.js";
import { groupOperationsByResource } from "./resource-grouper.js";
import { generateDtoContent, generateDtoFilename } from "./dto-builder.js";
import { generateEntityContent } from "./entity-builder.js";
import { generateResourceIndex, generateDomainIndex } from "./index-builder.js";

/**
 * Schema Generator configuration
 */
export interface SchemaGeneratorConfig {
  /** Include validation constraints */
  includeValidation?: boolean;

  /** Generate README.md */
  generateReadme?: boolean;

  /** Generate OUTPUT.txt summary */
  generateOutput?: boolean;
}

/**
 * Schema Generator v2 (Modular)
 */
export class SchemaGenerator extends Generator {
  readonly type: GeneratorType = "schema";
  readonly name = "Schema Generator";
  readonly version = "v7.1.0"; // Bumped for modular refactor

  private config: SchemaGeneratorConfig;

  constructor(config: SchemaGeneratorConfig = {}) {
    super();
    this.config = {
      includeValidation: true,
      generateReadme: true,
      generateOutput: true,
      ...config,
    };
  }

  async validate(context: GenerationContext): Promise<boolean> {
    if (!context.spec) {
      context.logger.error("No OpenAPI spec loaded");
      return false;
    }

    const operations = introspectOpenAPI(context.spec);
    if (operations.length === 0) {
      context.logger.warn("No operations found in spec");
      return false;
    }

    return true;
  }

  async clean(context: GenerationContext): Promise<void> {
    const schemaDir = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "schemas"
    );

    // Clean schemas folder except core-openapi-schemas-gen.ts
    if (await this.directoryExists(schemaDir)) {
      const entries = await readDirectory(schemaDir);

      for (const entry of entries) {
        const fullPath = path.join(schemaDir, entry);

        if (entry === "core-openapi-schemas-gen.ts") {
          continue; // Preserve this file
        }

        await cleanDirectory(fullPath);
      }
    }

    context.logger.debug(`Cleaned schemas directory: ${schemaDir}`);
  }

  private async directoryExists(dir: string): Promise<boolean> {
    try {
      await readDirectory(dir);
      return true;
    } catch {
      return false;
    }
  }

  protected async generateCode(
    context: GenerationContext
  ): Promise<GenerateResult> {
    const files: string[] = [];
    const warnings: string[] = [];

    if (!context.spec) {
      throw new Error("No spec loaded");
    }

    // Introspect OpenAPI (component)
    const operations = introspectOpenAPI(context.spec);
    context.logger.info(`Introspected ${operations.length} operations`);

    // Group by resource (component)
    const resourceGroups = groupOperationsByResource(operations);
    context.logger.info(
      `Grouped into ${Object.keys(resourceGroups).length} resources`
    );

    // Generate schemas
    const schemaDir = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "schemas"
    );

    await ensureDirectory(schemaDir);

    // Generate DTOs and entities for each resource
    for (const [resource, ops] of Object.entries(resourceGroups)) {
      const resourceFiles = await this.generateResourceSchemas(
        resource,
        ops,
        schemaDir,
        context
      );
      files.push(...resourceFiles);
    }

    // Generate domain-level index (component)
    const indexFile = await generateDomainIndex(resourceGroups, schemaDir);
    files.push(indexFile);

    // Generate README
    if (this.config.generateReadme) {
      const readmeFile = await this.generateReadme(schemaDir, context);
      files.push(readmeFile);
    }

    // Generate OUTPUT summary
    if (this.config.generateOutput) {
      const outputFile = await this.generateOutput(schemaDir, context);
      files.push(outputFile);
    }

    return { files, warnings };
  }

  /**
   * Generate schemas for a resource
   */
  private async generateResourceSchemas(
    resource: string,
    ops: any[],
    schemaDir: string,
    context: GenerationContext
  ): Promise<string[]> {
    const files: string[] = [];

    // Use kebab-case for directory names (per API standard)
    const resourceKebab = kebabCase(resource);
    const resourcePath = path.join(schemaDir, resourceKebab);
    const dtoPath = path.join(resourcePath, "dto");
    const entityPath = path.join(resourcePath, "entity");

    await ensureDirectory(dtoPath);
    await ensureDirectory(entityPath);

    // Generate DTOs (component)
    for (const op of ops) {
      const dtoFilename = generateDtoFilename(
        op.verb,
        op.resource,
        op.operationId
      );
      const dtoFilePath = path.join(dtoPath, dtoFilename);
      const dtoContent = generateDtoContent(op, context.spec!);

      await writeFile(dtoFilePath, dtoContent);
      files.push(dtoFilePath);
      context.logger.debug(`Generated ${resource}/dto/${dtoFilename}`);
    }

    // Generate entity (component)
    const firstOp = ops[0];
    if (!firstOp) {
      context.logger.warn(`No operations found for resource: ${resource}`);
      return files;
    }

    const entityFilename = `${kebabCase(
      singularizeResource(resource)
    )}.entity.ts`;
    const entityFilePath = path.join(entityPath, entityFilename);
    const entityContent = generateEntityContent(
      resource,
      firstOp.responseSchema,
      context.spec!
    );

    await writeFile(entityFilePath, entityContent);
    files.push(entityFilePath);
    context.logger.debug(`Generated ${resource}/entity/${entityFilename}`);

    // Generate resource index (component)
    const indexFile = await generateResourceIndex(
      resource,
      ops,
      resourcePath,
      entityFilename
    );
    files.push(indexFile);

    return files;
  }

  /**
   * Generate README.md
   */
  private async generateReadme(
    schemaDir: string,
    context: GenerationContext
  ): Promise<string> {
    const content = `# ${
      context.domain.name
    } - Schema Standards (Auto-Generated v7.1)

## Overview

This directory contains auto-generated Zod schemas for the **${
      context.domain.name
    }** domain.

All schemas are generated directly from the OpenAPI specification using the **Schema Generator v7.1** (Modular).

Manual edits are strongly discouraged.

## Structure

\`\`\`
schemas/
├── core-openapi-schemas-gen.ts   ⚠️ Generated by openapi-zod-client
├── index.ts                      🎯 Domain barrel export
├── {resource}/
│   ├── dto/
│   │   └── {verb}-{resource}[.suffix].dto.ts
│   ├── entity/
│   │   └── {resource}.entity.ts
│   └── index.ts
└── README.md (this file)
\`\`\`

## Generation

This schema folder was generated from:

\`\`\`bash
coregen generate schema ${context.domain.name}
\`\`\`

To regenerate after OpenAPI changes:

\`\`\`bash
pnpm run bundle:${context.domain.name}
coregen generate schema ${context.domain.name}
\`\`\`

## v7.1 Features (Modular Architecture)

- ✅ Modular component-based generator
- ✅ OpenAPI-driven (no hardcoded resources)
- ✅ Collision-safe DTO filenames
- ✅ Multi-parameter path DTOs
- ✅ Query parameter extraction
- ✅ allOf / anyOf response support
- ✅ Enum inference where safe
- ✅ Fallbacks for missing schemas
- ✅ Clean resource grouping
- ✅ Full TypeScript with strict mode

Generated: ${new Date().toISOString()}
`;

    const readmePath = path.join(schemaDir, "README.md");
    await writeFile(readmePath, content);
    return readmePath;
  }

  /**
   * Generate OUTPUT.txt summary
   */
  private async generateOutput(
    schemaDir: string,
    context: GenerationContext
  ): Promise<string> {
    const files = await this.getAllTsFiles(schemaDir);

    let output = "=".repeat(80) + "\n";
    output += `${context.domain.name.toUpperCase()} - ALL SCHEMAS (AUTO-GENERATED v7.1)\n`;
    output += "=".repeat(80) + "\n";
    output += `Generated: ${new Date().toISOString()}\n`;
    output += "=".repeat(80) + "\n\n";

    for (const file of files.sort()) {
      const relPath = path.relative(schemaDir, file);
      const content = await this.readFileContent(file);
      output += "=".repeat(80) + "\n";
      output += `FILE: ${relPath}\n`;
      output += "=".repeat(80) + "\n";
      output += content;
      output += "\n\n";
    }

    const outputPath = path.join(schemaDir, "OUTPUT.txt");
    await writeFile(outputPath, output);
    return outputPath;
  }

  /**
   * Get all TypeScript files recursively
   */
  private async getAllTsFiles(dir: string): Promise<string[]> {
    const files: string[] = [];

    try {
      const entries = await readDirectory(dir);

      for (const entry of entries) {
        const fullPath = path.join(dir, entry);

        // Skip node_modules
        if (entry === "node_modules") continue;

        // Check if directory (simple heuristic: has no extension)
        if (!entry.includes(".")) {
          const subFiles = await this.getAllTsFiles(fullPath);
          files.push(...subFiles);
        } else if (entry.endsWith(".ts")) {
          files.push(fullPath);
        }
      }
    } catch {
      // Directory doesn't exist or can't be read
    }

    return files;
  }

  /**
   * Read file content (simple implementation)
   */
  private async readFileContent(filePath: string): Promise<string> {
    const fs = await import("fs/promises");
    return fs.readFile(filePath, "utf-8");
  }
}
