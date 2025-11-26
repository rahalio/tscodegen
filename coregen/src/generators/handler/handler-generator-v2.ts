/**
 * Handler Generator v2 - Modular Architecture
 *
 * This is a refactored version broken into logical, testable components.
 * Each component has a single responsibility and can be tested in isolation.
 *
 * Components:
 * - parameter-builder.ts: Builds function parameters
 * - import-builder.ts: Generates imports and validation
 * - operation-classifier.ts: Identifies operation types
 * - repository-call-builder.ts: Builds repo method calls
 * - response-builder.ts: Builds response envelopes
 * - handler-body-builder.ts: Orchestrates body generation
 */

import path from "path";
import { Generator, type GenerateResult } from "../../core/generator.js";
import type { GenerationContext } from "../../core/context.js";
import type { GeneratorType } from "../../core/config.js";
import { extractOperations } from "../../utils/openapi.js";
import {
  pascalCase,
  camelCase,
  kebabCase,
  extractResourceFromOperationId,
} from "../../utils/string.js";
import {
  writeFile,
  ensureDirectory,
  cleanDirectory,
  fileExists,
} from "../../utils/file.js";
import {
  RepositoryIntrospector,
  type RepositoryAnalysis,
} from "../../utils/repository-introspection.js";

// Import modular components
import { buildHandlerParameters } from "./parameter-builder.js";
import { buildImports, buildValidationFunction } from "./import-builder.js";
import {
  isUpdateWithoutId,
  isListOperation,
  hasRequestBody as checkRequestBody,
} from "./operation-classifier.js";
import { buildHandlerBody } from "./handler-body-builder.js";

/**
 * Handler Generator Configuration
 */
export interface HandlerGeneratorConfig {
  /** Include repository imports */
  includeRepositories?: boolean;

  /** Include validation */
  includeValidation?: boolean;

  /** Include converters */
  includeConverters?: boolean;
}

/**
 * Handler Generator - Modular Architecture
 */
export class HandlerGenerator extends Generator {
  readonly type: GeneratorType = "handler";
  readonly name = "Handler Generator (Modular v2)";
  readonly version = "v2.0.0";

  private config: HandlerGeneratorConfig;
  private introspector: RepositoryIntrospector;
  private repositoryCache: Map<string, RepositoryAnalysis | null>;

  constructor(config: HandlerGeneratorConfig = {}) {
    super();
    this.config = {
      includeRepositories: true,
      includeValidation: true,
      includeConverters: true,
      ...config,
    };
    this.introspector = new RepositoryIntrospector();
    this.repositoryCache = new Map();
  }

  /**
   * Get or load repository analysis with caching
   */
  private async getRepositoryAnalysis(
    resource: string,
    context: GenerationContext
  ): Promise<RepositoryAnalysis | null> {
    if (this.repositoryCache.has(resource)) {
      return this.repositoryCache.get(resource)!;
    }

    const repoPath = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "repositories",
      `${kebabCase(resource)}-repository.ts`
    );

    const exists = await fileExists(repoPath);
    if (!exists) {
      this.repositoryCache.set(resource, null);
      return null;
    }

    const analysis = await this.introspector.analyzeRepository(repoPath);
    this.repositoryCache.set(resource, analysis);
    return analysis;
  }

  /**
   * Validate prerequisites
   */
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

  /**
   * Clean output directory
   */
  async clean(context: GenerationContext): Promise<void> {
    const outputDir = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "handlers"
    );
    await cleanDirectory(outputDir);
  }

  /**
   * Generate code - implements abstract method from Generator base class
   */
  protected async generateCode(
    context: GenerationContext
  ): Promise<GenerateResult> {
    const files: string[] = [];
    const warnings: string[] = [];

    // Extract operations
    const operations = extractOperations(context.spec!);
    context.logger.debug(`Found ${operations.length} operations`);

    // Group by resource
    const resourceMap = new Map<string, typeof operations>();
    for (const op of operations) {
      if (!op.operation.operationId) continue;

      const extracted = extractResourceFromOperationId(
        op.operation.operationId
      );
      if (!extracted) continue;

      const resource = extracted.resource;
      if (!resourceMap.has(resource)) {
        resourceMap.set(resource, []);
      }
      resourceMap.get(resource)!.push(op);
    }

    context.logger.debug(`Grouped into ${resourceMap.size} resources`);

    const handlersDir = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "handlers"
    );

    await ensureDirectory(handlersDir);

    // Generate handlers for each resource
    for (const [resource, ops] of resourceMap.entries()) {
      const resourceDir = path.join(handlersDir, kebabCase(resource) + "s");
      await ensureDirectory(resourceDir);

      for (const op of ops) {
        try {
          const file = await this.generateHandlerFile(
            op,
            resource,
            resourceDir,
            context
          );
          files.push(file);
        } catch (error) {
          warnings.push(
            `Failed to generate handler for ${op.operation.operationId}: ${error}`
          );
        }
      }

      // Generate resource index
      const indexFile = await this.generateResourceIndex(
        resource,
        ops,
        resourceDir,
        context
      );
      files.push(indexFile);
    }

    // Generate main index
    const mainIndexFile = await this.generateMainIndex(
      Array.from(resourceMap.keys()),
      handlersDir,
      context
    );
    files.push(mainIndexFile);

    return { files, warnings };
  }

  /**
   * Generate individual handler file
   */
  private async generateHandlerFile(
    operation: any,
    resource: string,
    resourceDir: string,
    context: GenerationContext
  ): Promise<string> {
    if (!operation.operation.operationId) {
      throw new Error("Operation missing operationId");
    }

    const extracted = extractResourceFromOperationId(
      operation.operation.operationId
    );
    if (!extracted) {
      throw new Error(
        `Could not extract resource from ${operation.operation.operationId}`
      );
    }

    const verb = extracted.verb;
    const fileName = `${kebabCase(verb)}-${kebabCase(resource)}.ts`;
    const filePath = path.join(resourceDir, fileName);

    // Get repository analysis
    const repoAnalysis = await this.getRepositoryAnalysis(resource, context);

    // Build parameters using modular component
    const paramInfo = buildHandlerParameters(
      operation.operation,
      resource,
      this.config.includeRepositories ?? true
    );

    // Determine operation type
    const isUpdateNoId = isUpdateWithoutId(verb, operation.operation);
    const hasReqBody = checkRequestBody(operation.operation);
    const isList = isListOperation(verb);

    // Build imports using modular component - with correct interface
    const imports = buildImports({
      includeRepositories: this.config.includeRepositories ?? true,
      hasRepository: repoAnalysis !== null,
      resource,
      isList,
      hasRequestBody: hasReqBody,
    });

    // Build validation function if needed
    const validationFunc = buildValidationFunction(hasReqBody);

    // Build handler body using modular component
    const handlerBody = buildHandlerBody(
      verb,
      operation.operation,
      resource,
      repoAnalysis,
      isUpdateNoId,
      context
    );

    // Compose file content
    const content = `${this.generateHeader(context)}

${imports}

${validationFunc}

/**
 * ${verb} ${resource} handler
 */
export async function ${camelCase(verb)}${pascalCase(resource)}(
  ${paramInfo.params.join(",\n  ")}
): Promise<${pascalCase(verb)}${pascalCase(resource)}Response> {
${handlerBody}
}
`;

    await writeFile(filePath, content);
    return filePath;
  }

  /**
   * Generate resource index file
   */
  private async generateResourceIndex(
    resource: string,
    operations: any[],
    resourceDir: string,
    context: GenerationContext
  ): Promise<string> {
    const indexPath = path.join(resourceDir, "index.ts");

    const exports = operations
      .filter((op) => op.operation.operationId)
      .map((op) => {
        const extracted = extractResourceFromOperationId(
          op.operation.operationId
        );
        if (!extracted) return null;

        const verb = extracted.verb;
        const fileName = `${kebabCase(verb)}-${kebabCase(resource)}.js`;
        return `export * from "./${fileName.replace(".js", ".js")}";`;
      })
      .filter((exp): exp is string => exp !== null);

    const content = `${this.generateHeader(context)}

${exports.join("\n")}
`;

    await writeFile(indexPath, content);
    return indexPath;
  }

  /**
   * Generate main index file
   */
  private async generateMainIndex(
    resources: string[],
    handlersDir: string,
    context: GenerationContext
  ): Promise<string> {
    const indexPath = path.join(handlersDir, "index.ts");

    const exports = resources.map((resource) => {
      const plural = `${kebabCase(resource)}s`;
      return `export * from "./${plural}/index.js";`;
    });

    const content = `${this.generateHeader(context)}

${exports.join("\n")}
`;

    await writeFile(indexPath, content);
    return indexPath;
  }
}
