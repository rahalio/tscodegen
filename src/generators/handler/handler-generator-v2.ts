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
  pluralizeResourceName,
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
import type { OpenAPISpec, Operation } from "../../core/context.js";
import type { Logger } from "../../core/logger.js";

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
   * Extract entity from operation response schema (smart entity detection)
   * This matches the logic in repository generator to ensure handlers find the correct repository
   */
  private extractEntityFromResponse(
    operation: Operation,
    spec: OpenAPISpec,
    logger?: Logger
  ): string | null {
    try {
      // Get the 200 response
      const response200 = operation.responses?.["200"];
      if (!response200) return null;

      // Get the JSON content schema
      const jsonContent = response200.content?.["application/json"];
      if (!jsonContent || !jsonContent.schema) return null;

      let schema: any = jsonContent.schema;

      // Handle $ref - resolve it first
      if ("$ref" in schema && typeof schema.$ref === "string") {
        const refName = schema.$ref.split("/").pop();
        if (!refName) return null;
        const resolvedSchema = spec.components?.schemas?.[refName];
        if (!resolvedSchema) return null;
        schema = resolvedSchema;
      }

      // Handle allOf (common pattern for extending base responses)
      if ("allOf" in schema && Array.isArray(schema.allOf)) {
        // Merge properties from allOf items
        let mergedProperties: any = {};
        for (const item of schema.allOf) {
          let itemSchema = item;
          if ("$ref" in item && typeof item.$ref === "string") {
            const refName = item.$ref.split("/").pop();
            if (refName) {
              const resolved = spec.components?.schemas?.[refName];
              if (resolved) {
                itemSchema = resolved;
                // Skip base envelope references
                if (
                  refName.includes("Envelope") ||
                  refName.includes("Response") ||
                  !("properties" in itemSchema)
                ) {
                  continue;
                }
              } else {
                continue;
              }
            } else {
              continue;
            }
          }
          // Merge properties from this item
          if ("properties" in itemSchema && itemSchema.properties) {
            mergedProperties = { ...mergedProperties, ...itemSchema.properties };
          }
        }
        // If we found merged properties, use them
        if (Object.keys(mergedProperties).length > 0) {
          schema = { type: "object", properties: mergedProperties };
        } else {
          // Fallback: use the last non-$ref item with properties
          for (const item of schema.allOf.reverse()) {
            if (!("$ref" in item) && "properties" in item) {
              schema = item;
              break;
            }
          }
        }
      }

      // Navigate through the response structure to find the entity
      const findEntityInProperties = (props: any, path = ""): string | null => {
        if (!props || typeof props !== "object") return null;

        // Check for direct items array with $ref
        if (props.items) {
          if (props.items.$ref && typeof props.items.$ref === "string") {
            const entityName = props.items.$ref.split("/").pop();
            logger?.debug(`Found entity at ${path}.items: ${entityName}`);
            return entityName || null;
          }
          // Check nested items.items.$ref (array of entities)
          if (
            props.items.items &&
            props.items.items.$ref &&
            typeof props.items.items.$ref === "string"
          ) {
            const entityName = props.items.items.$ref.split("/").pop();
            logger?.debug(`Found entity at ${path}.items.items: ${entityName}`);
            return entityName || null;
          }
          // Recursively check nested items structure
          if (props.items.properties) {
            const result = findEntityInProperties(
              props.items.properties,
              `${path}.items`
            );
            if (result) return result;
          }
        }

        // Check data property - it might be an object with properties
        if (props.data) {
          // If data has a direct $ref (simple DataEnvelope)
          if (props.data.$ref && typeof props.data.$ref === "string") {
            const entityName = props.data.$ref.split("/").pop();
            logger?.debug(`Found entity at ${path}.data: ${entityName}`);
            return entityName || null;
          }
          // If data has properties, recurse into them
          if (props.data.properties) {
            const dataResult = findEntityInProperties(
              props.data.properties,
              `${path}.data`
            );
            if (dataResult) return dataResult;
          }
          // If data is an object, recurse into it
          if (typeof props.data === "object" && !props.data.$ref) {
            const dataResult = findEntityInProperties(props.data, `${path}.data`);
            if (dataResult) return dataResult;
          }
        }

        // Check all properties recursively
        for (const [key, value] of Object.entries(props)) {
          if (key === "items" || key === "data") continue; // Already checked
          if (value && typeof value === "object") {
            // Check if it's a schema object with properties
            if ("properties" in value) {
              const result = findEntityInProperties(
                value.properties,
                `${path}.${key}`
              );
              if (result) return result;
            }
            // Or if it's a direct object, recurse
            else if (!("$ref" in value)) {
              const result = findEntityInProperties(value, `${path}.${key}`);
              if (result) return result;
            }
          }
        }

        return null;
      };

      if ("properties" in schema && schema.properties) {
        const entityName = findEntityInProperties(schema.properties, "root");
        if (entityName) {
          return entityName;
        }
      }

      return null;
    } catch (error) {
      logger?.debug(
        `Error extracting entity from response: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      return null;
    }
  }

  /**
   * Get or load repository analysis with caching
   * Uses smart entity detection to find the correct repository name
   */
  private async getRepositoryAnalysis(
    resource: string,
    operation: Operation,
    context: GenerationContext
  ): Promise<RepositoryAnalysis | null> {
    // Try smart entity detection first (for LIST and GET operations)
    const verb = extractResourceFromOperationId(operation.operationId || "")?.verb;
    let actualResource = resource;

    if ((verb === "list" || verb === "get") && context.spec) {
      const detectedEntity = this.extractEntityFromResponse(
        operation,
        context.spec,
        context.logger
      );
      if (detectedEntity) {
        actualResource = detectedEntity;
        context.logger.debug(
          `Smart entity detection: ${operation.operationId} → ${detectedEntity} (was ${resource})`
        );
      }
    }

    // Check cache with actual resource name
    if (this.repositoryCache.has(actualResource)) {
      return this.repositoryCache.get(actualResource)!;
    }

    // Try actual resource first
    let repoPath = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "repositories",
      `${kebabCase(actualResource)}-repository.ts`
    );

    let exists = await fileExists(repoPath);
    if (!exists && actualResource !== resource) {
      // Fallback to original resource name if smart detection didn't find a match
      context.logger.debug(
        `Repository not found at ${repoPath}, trying original resource: ${resource}`
      );
      repoPath = path.join(
        context.config.paths.coreOutputDir,
        context.domain.name,
        "repositories",
        `${kebabCase(resource)}-repository.ts`
      );
      exists = await fileExists(repoPath);
      if (exists) {
        actualResource = resource; // Use original resource name
      }
    }

    if (!exists) {
      this.repositoryCache.set(actualResource, null);
      return null;
    }

    const analysis = await this.introspector.analyzeRepository(repoPath);
    this.repositoryCache.set(actualResource, analysis);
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

      // Use singularized resource for grouping (consistent with repository naming)
      // Example: getWalletBalance and listWalletBalances both group under "WalletBalance"
      //
      // TODO: Future Enhancement - Semantic Pluralization
      // If we need true semantic plural operations (e.g., getWalletBalances returning array),
      // enhance this logic to:
      // 1. Check response schema to determine if semantically plural
      // 2. Use originalResource for grouping if plural
      // 3. Adjust repository lookup to handle both singular/plural names
      // Currently all operationIds must use singular form to match repository naming convention.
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
      // Use pluralizeResourceName to handle edge cases like "status" → "status" (not "statuss")
      // and compound words like "shareholder-registry" → "shareholder-registries"
      const pluralResource = pluralizeResourceName(resource);
      const resourceDir = path.join(handlersDir, kebabCase(pluralResource));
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
    // Use originalResource for filename to preserve plural forms (e.g., list-invoice-payments.ts)
    const fileName = `${kebabCase(verb)}-${kebabCase(
      extracted.originalResource
    )}.ts`;
    const filePath = path.join(resourceDir, fileName);

    // For GET operations, use originalResource to preserve plural forms in function names
    // e.g., getWalletBalances (not getWalletBalance) when semantically plural
    const functionResourceName =
      verb === "get" && extracted.originalResource !== extracted.resource
        ? extracted.originalResource
        : resource;

    // Get repository analysis (with smart entity detection)
    const repoAnalysis = await this.getRepositoryAnalysis(
      resource,
      operation.operation,
      context
    );

    // Determine actual resource name for imports and parameters
    // Use smart entity detection result if available
    let actualResourceForCode = resource;
    if ((verb === "list" || verb === "get") && context.spec) {
      const detectedEntity = this.extractEntityFromResponse(
        operation.operation,
        context.spec,
        context.logger
      );
      if (detectedEntity) {
        actualResourceForCode = detectedEntity;
      }
    }

    // Build parameters using modular component
    // Use actualResourceForCode for repository parameter name
    const paramInfo = buildHandlerParameters(
      operation.operation,
      actualResourceForCode,
      this.config.includeRepositories ?? true,
      repoAnalysis !== null, // Pass whether repository exists
      context.spec, // Pass spec for resolving parameter $refs
      operation.path // Pass path to extract path-level parameters
    );

    // Determine operation type - pass path parameters for accurate ID detection
    const pathParams = operation.pathItem?.parameters || [];

    const isUpdateNoId = isUpdateWithoutId(
      verb,
      operation.operation,
      pathParams
    );
    const hasReqBody = checkRequestBody(operation.operation);
    const isList = isListOperation(verb);
    const isCreateOp = verb.toLowerCase() === "create";
    const isDeleteOp = verb.toLowerCase() === "delete";

    // Check if operation returns 204 No Content (DELETE or UPDATE operations)
    const returns204 = operation.operation.responses?.["204"] !== undefined;
    const isNoContentOp = isDeleteOp || returns204;

    // Check if operation returns binary content (not JSON)
    const response200 = operation.operation.responses?.["200"];
    const hasJsonContent = response200?.content?.["application/json"] !== undefined;
    const hasBinaryContent = response200?.content &&
      Object.keys(response200.content).some(key => key !== "application/json");
    const isBinaryResponse = hasBinaryContent && !hasJsonContent;

    // Derive response type name from operation ID (e.g., createMarket → CreateMarketResponse)
    // DELETE and 204 operations return No Content, so use Promise<void> and don't import response type
    // Binary responses may have different type names - try to find matching type or use generic
    let responseTypeName = isNoContentOp
      ? "void"
      : pascalCase(operation.operation.operationId) + "Response";

    // For binary responses, try alternative naming (e.g., getDocumentContent → GetDocumentResponse)
    if (isBinaryResponse && verb.toLowerCase() === "get") {
      // Special case: getDocumentContent uses GetDocumentResponse instead of GetDocumentContentResponse
      if (operation.operation.operationId === "getDocumentContent") {
        responseTypeName = "GetDocumentResponse";
      }
    }

    // Build imports using modular component - with correct interface
    // Use actualResourceForCode for repository import name
    // For delete operations, don't import response type (pass undefined)
    const imports = buildImports({
      includeRepositories: this.config.includeRepositories ?? true,
      hasRepository: repoAnalysis !== null,
      resource: actualResourceForCode, // Use detected entity name for repository import
      isList,
      hasRequestBody: hasReqBody,
      isCreate: isCreateOp,
      operationId: operation.operation.operationId,
      responseTypeName: isNoContentOp ? undefined : responseTypeName,
      domainName: context.domain.name, // Pass domain name for domain-specific ID prefix function
    });

    // Build validation function if needed
    const hasQueryParams = operation.operation.parameters?.some((p: any) => {
      // Resolve $ref if needed
      const resolved =
        p.$ref && context.spec?.components?.parameters
          ? context.spec.components.parameters[p.$ref.split("/").pop()]
          : p;
      return resolved?.in === "query";
    });
    const validationFunc = buildValidationFunction(hasReqBody, hasQueryParams);

    // Build handler body using modular component
    // Use actualResourceForCode for repository method calls
    const handlerBody = buildHandlerBody(
      verb,
      operation.operation,
      actualResourceForCode,
      repoAnalysis,
      isUpdateNoId,
      context,
      paramInfo // Pass parameter info for repository calls
    );

    // Compose file content
    const content = `${this.generateHeader(context)}

${imports}

${validationFunc}

/**
 * ${verb} ${functionResourceName} handler
 */
export async function ${camelCase(verb)}${pascalCase(functionResourceName)}(
  ${paramInfo.params.join(",\n  ")}
): Promise<${responseTypeName}> {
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
    _resource: string, // Kept for API consistency, using extracted.originalResource for filenames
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
        // Use originalResource for filename to preserve plural forms (e.g., list-auth-sessions.js)
        const fileName = `${kebabCase(verb)}-${kebabCase(
          extracted.originalResource
        )}.js`;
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
      // Use pluralizeResourceName to match the folder names created in generateCode
      // This handles edge cases like "status" → "status" (not "statuss")
      // and compound words like "shareholder-registry" → "shareholder-registries"
      const plural = kebabCase(pluralizeResourceName(resource));
      return `export * from "./${plural}/index.js";`;
    });

    const content = `${this.generateHeader(context)}

${exports.join("\n")}
`;

    await writeFile(indexPath, content);
    return indexPath;
  }
}
