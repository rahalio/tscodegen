/**
 * Repository Generator v2 - Modular Architecture
 *
 * Generates repository interfaces from OpenAPI operations using modular components.
 *
 * Components:
 * - resource-extractor.ts: Extract resource info from operations
 * - crud-detector.ts: Detect CRUD operations
 * - type-extractor.ts: Extract request/response types
 * - interface-builder.ts: Build repository interface
 * - import-builder.ts: Build imports
 */

import path from "path";
import { Generator } from "../../core/generator.js";
import type { GenerateResult } from "../../core/generator.js";
import type { GenerationContext } from "../../core/context.js";
import type { GeneratorType } from "../../core/config.js";
import { extractOperations } from "../../utils/openapi.js";
import { pascalCase, kebabCase } from "../../utils/string.js";
import {
  writeFile,
  ensureDirectory,
  cleanDirectory,
} from "../../utils/file.js";

// Import modular components
import {
  groupOperationsByResource,
  type ResourceOperation,
} from "./resource-extractor.js";
import {
  detectCrudOperations,
  detectActionOperations,
} from "./crud-detector.js";
import {
  buildRepositoryTypes,
  validateEntityTypeWithReason,
  extractRequestBodyType,
} from "./type-extractor.js";
import {
  buildExtendsClause,
  buildTypeImports,
  buildCreateMethod,
  buildUpdateMethod,
  buildDeleteMethod,
  buildActionMethods,
  buildRepositoryInterface,
} from "./interface-builder.js";
import { buildImportsSection } from "./import-builder.js";

/**
 * Repository Generator Configuration
 */
export interface RepositoryGeneratorConfig {
  /** Include JSDoc comments */
  includeJsDocs?: boolean;

  /** Include validation of entity types */
  validateEntityTypes?: boolean;
}

/**
 * Repository Generator v2 - Modular Architecture
 */
export class RepositoryGenerator extends Generator {
  readonly type: GeneratorType = "repository";
  readonly name = "Repository Generator (Modular v2)";
  readonly version = "v2.0.0";

  private config: RepositoryGeneratorConfig;

  constructor(config: RepositoryGeneratorConfig = {}) {
    super();
    this.config = {
      includeJsDocs: true,
      validateEntityTypes: true,
      ...config,
    };
  }

  async validate(context: GenerationContext): Promise<boolean> {
    if (!context.spec) {
      context.logger.error("No OpenAPI spec loaded");
      return false;
    }

    const operations = extractOperations(context.spec);
    if (operations.length === 0) {
      context.logger.warn("No operations found in spec");
      return false;
    }

    return true;
  }

  async clean(context: GenerationContext): Promise<void> {
    const repoDir = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "repositories"
    );

    await cleanDirectory(repoDir);
    context.logger.debug(`Cleaned repositories directory: ${repoDir}`);
  }

  protected async generateCode(
    context: GenerationContext
  ): Promise<GenerateResult> {
    const files: string[] = [];
    const warnings: string[] = [];

    if (!context.spec) {
      throw new Error("No spec loaded");
    }

    // Extract operations
    const operations = extractOperations(context.spec);
    context.logger.info(`Found ${operations.length} operations`);

    // Group operations by resource using modular component (pass spec and logger for smart entity detection)
    const resourceGroups = groupOperationsByResource(
      operations,
      context.spec,
      context.logger
    );

    // Enrich with request body types
    for (const [, ops] of resourceGroups) {
      for (const op of ops) {
        op.requestBodyType = extractRequestBodyType(op.operation, context.spec);
      }
    }

    context.logger.info(`Grouped into ${resourceGroups.size} resources`);

    // Generate repositories
    const repoDir = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "repositories"
    );

    await ensureDirectory(repoDir);

    // Track which resources were actually generated
    const generatedResources: string[] = [];
    const skippedResources: Array<{
      resource: string;
      reason: string;
      operations: string[];
    }> = [];

    for (const [resource, ops] of resourceGroups) {
      try {
        // Validate entity type exists
        if (this.config.validateEntityTypes) {
          const validation = validateEntityTypeWithReason(
            context.spec,
            resource
          );
          if (!validation.valid) {
            skippedResources.push({
              resource,
              reason: validation.reason || "Unknown validation failure",
              operations: ops.map((o) => o.operationId),
            });
            context.logger.warn(
              `Skipping ${resource} repository: ${validation.reason}`
            );
            continue;
          }
        }

        const repoFile = await this.generateRepositoryFile(
          resource,
          ops,
          repoDir,
          context
        );
        files.push(repoFile);
        generatedResources.push(resource); // Track successful generation
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        warnings.push(`Failed to generate ${resource}: ${message}`);
        context.logger.warn(`Failed to generate ${resource}:`, error);
      }
    }

    // Generate index - only export repositories that were actually generated
    const indexFile = await this.generateIndexFile(
      generatedResources,
      repoDir,
      context
    );
    files.push(indexFile);

    // Log skip summary if any resources were skipped
    if (skippedResources.length > 0) {
      context.logger.warn(
        `Skipped ${skippedResources.length} resource(s) during repository generation`
      );
      skippedResources.forEach(({ resource, reason, operations }) => {
        context.logger.debug(
          `  - ${resource}: ${reason} (operations: ${operations.join(", ")})`
        );
      });
    }

    return {
      files,
      warnings,
      skipped:
        skippedResources.length > 0 ? { resources: skippedResources } : undefined,
    };
  }

  /**
   * Generate repository file using modular components
   */
  private async generateRepositoryFile(
    resource: string,
    operations: ResourceOperation[],
    repoDir: string,
    context: GenerationContext
  ): Promise<string> {
    const entity = pascalCase(resource);
    const repoName = `${entity}Repository`;

    // Detect operations using modular component
    const crud = detectCrudOperations(operations);
    const actions = detectActionOperations(operations);

    // Build types using modular component
    const types = buildRepositoryTypes(resource, operations);

    // Build interface components
    const extendsClause = buildExtendsClause(crud, actions, types);
    const typeImports = buildTypeImports(crud, types);
    const createMethod = buildCreateMethod(crud, entity, types);
    const updateMethod = buildUpdateMethod(crud, entity, types);
    const deleteMethod = buildDeleteMethod(crud, entity);
    const actionMethods = buildActionMethods(actions, entity);

    // Build complete code
    const header = this.generateHeader(context, `Resource: ${entity}`);
    const imports = buildImportsSection(typeImports, extendsClause);
    const interfaceCode = buildRepositoryInterface(
      repoName,
      extendsClause,
      createMethod,
      updateMethod,
      deleteMethod,
      actionMethods
    );

    const content = `${header}

${imports}

${interfaceCode}`;

    const fileName = `${kebabCase(resource)}-repository.ts`;
    const filePath = path.join(repoDir, fileName);

    await writeFile(filePath, content);
    return filePath;
  }

  /**
   * Generate index file
   */
  private async generateIndexFile(
    generatedResources: string[],
    repoDir: string,
    context: GenerationContext
  ): Promise<string> {
    const indexPath = path.join(repoDir, "index.ts");

    const header = this.generateHeader(context);

    const exports = generatedResources
      .sort()
      .map((resource) => {
        const fileName = `${kebabCase(resource)}-repository.js`;
        return `export * from "./${fileName}";`;
      })
      .join("\n");

    const content = `${header}
/**
 * Repository exports
 */

${exports}
`;

    await writeFile(indexPath, content);
    return indexPath;
  }
}
