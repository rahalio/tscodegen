/**
 * Base Generator class - all generators extend this
 */

import type { GenerationContext } from "./context.js";
import type { GenerationResult, GeneratorType } from "./config.js";
import { GenerationError } from "./errors.js";

/**
 * Generator interface
 */
export interface IGenerator {
  /** Generator type */
  readonly type: GeneratorType;

  /** Generator name */
  readonly name: string;

  /** Generator version */
  readonly version: string;

  /** Generate code */
  generate(context: GenerationContext): Promise<GenerationResult>;

  /** Validate prerequisites */
  validate(context: GenerationContext): Promise<boolean>;

  /** Clean output directory */
  clean(context: GenerationContext): Promise<void>;
}

/**
 * Abstract base generator
 */
export abstract class Generator implements IGenerator {
  abstract readonly type: GeneratorType;
  abstract readonly name: string;
  abstract readonly version: string;

  /**
   * Main generation method - template pattern
   */
  async generate(context: GenerationContext): Promise<GenerationResult> {
    const startTime = Date.now();
    const filesGenerated: string[] = [];
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      context.logger.step(`${this.name} - Starting generation`);

      // Validate prerequisites
      const isValid = await this.validate(context);
      if (!isValid) {
        throw new GenerationError(
          `Validation failed for ${this.name}`,
          this.name,
          context.domain.name
        );
      }

      // Pre-generation hook
      await this.beforeGenerate(context);

      // Generate code
      const generated = await this.generateCode(context);
      filesGenerated.push(...generated.files);
      warnings.push(...generated.warnings);

      // Post-generation hook
      await this.afterGenerate(context);

      const duration = Date.now() - startTime;
      context.logger.success(
        `${this.name} - Generated ${filesGenerated.length} files in ${duration}ms`
      );

      return {
        success: true,
        generator: this.type,
        domain: context.domain.name,
        filesGenerated,
        errors,
        warnings,
        duration,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      errors.push(errorMessage);

      context.logger.error(`${this.name} - Generation failed`, error);

      return {
        success: false,
        generator: this.type,
        domain: context.domain.name,
        filesGenerated,
        errors,
        warnings,
        duration,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Validate prerequisites - override in subclasses
   */
  async validate(context: GenerationContext): Promise<boolean> {
    // Default: check spec exists
    if (!context.spec) {
      context.logger.error(`${this.name} - No OpenAPI spec loaded`);
      return false;
    }
    return true;
  }

  /**
   * Clean output directory
   */
  async clean(context: GenerationContext): Promise<void> {
    context.logger.debug(`${this.name} - Cleaning output directory`);
    // Implemented by subclasses
  }

  /**
   * Generate code - must be implemented by subclasses
   */
  protected abstract generateCode(
    context: GenerationContext
  ): Promise<GenerateResult>;

  /**
   * Before generation hook - override in subclasses
   */
  protected async beforeGenerate(context: GenerationContext): Promise<void> {
    // Default: no-op
    context.logger.debug(`${this.name} - Before generate hook`);
  }

  /**
   * After generation hook - override in subclasses
   */
  protected async afterGenerate(context: GenerationContext): Promise<void> {
    // Default: no-op
    context.logger.debug(`${this.name} - After generate hook`);
  }

  /**
   * Generate file header with metadata
   */
  protected generateHeader(
    context: GenerationContext,
    additionalInfo?: string
  ): string {
    const { timestamp, sourcePath } = context.metadata;

    return `/**
 * AUTO-GENERATED CODE — DO NOT EDIT
 *
 * Generator: ${this.name} ${this.version}
 * Generated: ${timestamp}
 * Source: ${sourcePath}${additionalInfo ? `\n * ${additionalInfo}` : ""}
 */
`;
  }
}

/**
 * Generation result from generateCode
 */
export interface GenerateResult {
  files: string[];
  warnings: string[];
  skipped?: {
    resources?: Array<{
      resource: string;
      reason: string;
      operations: string[];
    }>;
    operations?: {
      totalOperations: number;
      skipped: {
        noOperationId: number;
        endsWithById: number;
        verbExtractionFailed: number;
        actionLikeResource: number;
      };
      groupedResources: number;
    };
  };
}
