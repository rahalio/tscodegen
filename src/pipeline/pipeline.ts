/**
 * Pipeline Orchestrator
 *
 * Coordinates all code generators in the correct sequence.
 * Replaces bash codegen-pipeline.sh with TypeScript orchestration.
 *
 * Pipeline Flow:
 * 1. Bundle YAML → JSON (redocly)
 * 2. Generate Zod Validators (openapi-zod-client wrapper)
 * 3. Generate TypeScript Types (openapi-typescript → types-generator)
 * 4. Generate Schemas (schema-generator)
 * 5. Generate Repositories (repository-generator)
 * 6. Generate Handlers (handler-generator)
 * 7. Generate Converters (converter-generator)
 * 8. Validate Build (optional)
 *
 * Features:
 * - Multi-domain or single-domain execution
 * - Progress tracking and error handling
 * - Rollback on failure (optional)
 * - Detailed logging with colors
 * - Exit codes for CI/CD integration
 */

import { Logger, createLogger } from "../core/logger.js";
import { CoreGenConfig, createDefaultConfig } from "../core/config.js";
import { createContext } from "../core/context.js";
import { loadSpec } from "../utils/openapi.js";
import { HandlerGenerator } from "../generators/handler/index.js";
import { RepositoryGenerator } from "../generators/repository/index.js";
import { SchemaGenerator } from "../generators/schema/index.js";
import { TypesGenerator } from "../generators/types/index.js";
import { ValidatorGenerator } from "../generators/validator/validator-generator.js";
import { ConverterGenerator } from "../generators/converter/index.js";
import { exec } from "child_process";
import { promisify } from "util";
import path from "path";
import { fileExists } from "../utils/file.js";

const execAsync = promisify(exec);

/**
 * Pipeline execution options
 */
export interface PipelineOptions {
  /** Target domain(s) to process */
  domains: string[];
  /** Clean output directories before generation */
  clean?: boolean;
  /** Skip build validation step */
  noBuild?: boolean;
  /** Verbose logging */
  verbose?: boolean;
  /** Log level */
  logLevel?: "debug" | "info" | "warn" | "error";
  /** Rollback on failure */
  rollback?: boolean;
}

/**
 * Pipeline step result
 */
interface StepResult {
  step: string;
  domain: string;
  success: boolean;
  duration: number;
  error?: string;
}

/**
 * Pipeline execution result
 */
export interface PipelineResult {
  success: boolean;
  totalDuration: number;
  steps: StepResult[];
  domainsProcessed: number;
  domainsSucceeded: number;
  domainsFailed: number;
  errors: string[];
}

/**
 * Pipeline Orchestrator
 *
 * Manages the complete code generation pipeline
 */
export class Pipeline {
  private logger: Logger;
  private config: CoreGenConfig;
  private results: StepResult[] = [];

  constructor(private options: PipelineOptions) {
    this.logger = createLogger({
      level: options.logLevel || "info",
      verbose: options.verbose || false,
    });

    this.config = createDefaultConfig({
      logLevel: options.logLevel || "info",
      verbose: options.verbose || false,
    });
  }

  /**
   * Execute the complete pipeline
   */
  async execute(): Promise<PipelineResult> {
    const startTime = Date.now();

    this.logger.header("CoreGen Pipeline");
    this.logger.info(`Processing ${this.options.domains.length} domain(s)`);

    const errors: string[] = [];
    let succeeded = 0;
    let failed = 0;

    for (const domain of this.options.domains) {
      this.logger.step(`Processing domain: ${domain}`);

      try {
        await this.processDomain(domain);
        succeeded++;
        this.logger.success(`✅ Completed domain: ${domain}`);
      } catch (error) {
        failed++;
        const errorMsg = error instanceof Error ? error.message : String(error);
        errors.push(`${domain}: ${errorMsg}`);
        this.logger.error(`❌ Failed domain: ${domain} - ${errorMsg}`);

        if (!this.options.rollback) {
          // Continue to next domain
          continue;
        } else {
          // Stop pipeline and rollback
          this.logger.error("Pipeline failed, stopping execution");
          break;
        }
      }
    }

    const totalDuration = Date.now() - startTime;

    const result: PipelineResult = {
      success: failed === 0,
      totalDuration,
      steps: this.results,
      domainsProcessed: succeeded + failed,
      domainsSucceeded: succeeded,
      domainsFailed: failed,
      errors,
    };

    this.printSummary(result);

    return result;
  }

  /**
   * Process a single domain through all pipeline steps
   */
  private async processDomain(domainName: string): Promise<void> {
    // Step 1: Bundle YAML → JSON
    await this.runStep("bundle", domainName, async () => {
      await this.bundleSpec(domainName);
    });

    // Step 2: Generate Validators
    await this.runStep("validators", domainName, async () => {
      await this.generateValidators(domainName);
    });

    // Step 2.5: Generate OpenAPI Types (raw types from spec)
    await this.runStep("openapi-types", domainName, async () => {
      await this.generateOpenAPITypes(domainName);
    });

    // Step 3: Generate Types (domain-specific types)
    await this.runStep("types", domainName, async () => {
      await this.generateTypes(domainName);
    });

    // Step 4: Generate Schemas
    await this.runStep("schemas", domainName, async () => {
      await this.generateSchemas(domainName);
    });

    // Step 5: Generate Repositories
    await this.runStep("repositories", domainName, async () => {
      await this.generateRepositories(domainName);
    });

    // Step 6: Generate Handlers
    await this.runStep("handlers", domainName, async () => {
      await this.generateHandlers(domainName);
    });

    // Step 7: Generate Converters
    await this.runStep("converters", domainName, async () => {
      await this.generateConverters(domainName);
    });
  }

  /**
   * Run a pipeline step with timing and error handling
   */
  private async runStep(
    step: string,
    domain: string,
    fn: () => Promise<void>
  ): Promise<void> {
    const startTime = Date.now();

    try {
      await fn();

      const duration = Date.now() - startTime;
      this.results.push({
        step,
        domain,
        success: true,
        duration,
      });

      this.logger.success(`  ✓ ${step} (${duration}ms)`);
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : String(error);

      this.results.push({
        step,
        domain,
        success: false,
        duration,
        error: errorMsg,
      });

      this.logger.error(`  ✗ ${step} failed: ${errorMsg}`);
      throw error;
    }
  }

  /**
   * Step 1: Bundle OpenAPI YAML to JSON
   */
  private async bundleSpec(domain: string): Promise<void> {
    const specPath = path.join(this.config.paths.openApiDir, `${domain}.yaml`);
    const bundledPath = path.join(
      this.config.paths.bundledDir,
      `${domain}.json`
    );

    if (!(await fileExists(specPath))) {
      throw new Error(`OpenAPI spec not found: ${specPath}`);
    }

    // Use redocly CLI to bundle
    const cmd = `npx -y @redocly/cli@latest bundle "${specPath}" --output "${bundledPath}"`;

    try {
      await execAsync(cmd, { cwd: this.config.paths.projectRoot });
    } catch (error) {
      throw new Error(`Failed to bundle ${domain}.yaml: ${error}`);
    }

    // Verify bundled file exists
    if (!(await fileExists(bundledPath))) {
      throw new Error(`Bundled file not created: ${bundledPath}`);
    }
  }

  /**
   * Step 2: Generate Zod Validators
   */
  private async generateValidators(domain: string): Promise<void> {
    const bundledPath = path.join(
      this.config.paths.bundledDir,
      `${domain}.json`
    );
    const spec = await loadSpec(bundledPath);

    const domainConfig = {
      name: domain,
      specPath: path.join(this.config.paths.openApiDir, `${domain}.yaml`),
      bundledPath,
      outputDir: path.join(this.config.paths.coreOutputDir, domain),
      enabled: true,
    };

    const context = createContext(this.config, domainConfig, this.logger, spec);
    const generator = new ValidatorGenerator();

    if (this.options.clean) {
      await generator.clean(context);
    }

    await generator.generate(context);
  }

  /**
   * Step 2.5: Generate OpenAPI TypeScript Types (openapi-typescript)
   * These are the raw types from the OpenAPI spec, before domain-specific processing
   */
  private async generateOpenAPITypes(domain: string): Promise<void> {
    const bundledPath = path.join(
      this.config.paths.bundledDir,
      `${domain}.json`
    );
    const outputPath = path.join(
      this.config.paths.coreOutputDir,
      "shared",
      "types",
      "generated-types",
      `${domain}.types.ts`
    );

    // Ensure output directory exists
    const outputDir = path.dirname(outputPath);
    try {
      await execAsync(`mkdir -p "${outputDir}"`, {
        cwd: this.config.paths.projectRoot,
      });
    } catch (error) {
      throw new Error(`Failed to create output directory: ${error}`);
    }

    // Run openapi-typescript
    const cmd = `npx openapi-typescript "${bundledPath}" -o "${outputPath}"`;

    try {
      await execAsync(cmd, { cwd: this.config.paths.projectRoot });
    } catch (error) {
      throw new Error(`Failed to generate OpenAPI types: ${error}`);
    }

    // Verify file was created
    if (!(await fileExists(outputPath))) {
      throw new Error(`OpenAPI types file not created: ${outputPath}`);
    }
  }

  /**
   * Step 3: Generate TypeScript Types
   */
  private async generateTypes(domain: string): Promise<void> {
    const bundledPath = path.join(
      this.config.paths.bundledDir,
      `${domain}.json`
    );
    const spec = await loadSpec(bundledPath);

    const domainConfig = {
      name: domain,
      specPath: path.join(this.config.paths.openApiDir, `${domain}.yaml`),
      bundledPath,
      outputDir: path.join(this.config.paths.coreOutputDir, domain),
      enabled: true,
    };

    const context = createContext(this.config, domainConfig, this.logger, spec);
    const generator = new TypesGenerator();

    if (this.options.clean) {
      await generator.clean(context);
    }

    await generator.generate(context);
  }

  /**
   * Step 4: Generate Schemas
   */
  private async generateSchemas(domain: string): Promise<void> {
    const bundledPath = path.join(
      this.config.paths.bundledDir,
      `${domain}.json`
    );
    const spec = await loadSpec(bundledPath);

    const domainConfig = {
      name: domain,
      specPath: path.join(this.config.paths.openApiDir, `${domain}.yaml`),
      bundledPath,
      outputDir: path.join(this.config.paths.coreOutputDir, domain),
      enabled: true,
    };

    const context = createContext(this.config, domainConfig, this.logger, spec);
    const generator = new SchemaGenerator();

    if (this.options.clean) {
      await generator.clean(context);
    }

    await generator.generate(context);
  }

  /**
   * Step 5: Generate Repositories
   */
  private async generateRepositories(domain: string): Promise<void> {
    const bundledPath = path.join(
      this.config.paths.bundledDir,
      `${domain}.json`
    );
    const spec = await loadSpec(bundledPath);

    const domainConfig = {
      name: domain,
      specPath: path.join(this.config.paths.openApiDir, `${domain}.yaml`),
      bundledPath,
      outputDir: path.join(this.config.paths.coreOutputDir, domain),
      enabled: true,
    };

    const context = createContext(this.config, domainConfig, this.logger, spec);
    const generator = new RepositoryGenerator();

    if (this.options.clean) {
      await generator.clean(context);
    }

    await generator.generate(context);
  }

  /**
   * Step 6: Generate Handlers
   */
  private async generateHandlers(domain: string): Promise<void> {
    const bundledPath = path.join(
      this.config.paths.bundledDir,
      `${domain}.json`
    );
    const spec = await loadSpec(bundledPath);

    const domainConfig = {
      name: domain,
      specPath: path.join(this.config.paths.openApiDir, `${domain}.yaml`),
      bundledPath,
      outputDir: path.join(this.config.paths.coreOutputDir, domain),
      enabled: true,
    };

    const context = createContext(this.config, domainConfig, this.logger, spec);
    const generator = new HandlerGenerator();

    if (this.options.clean) {
      await generator.clean(context);
    }

    await generator.generate(context);
  }

  /**
   * Step 7: Generate Converters
   */
  private async generateConverters(domain: string): Promise<void> {
    const bundledPath = path.join(
      this.config.paths.bundledDir,
      `${domain}.json`
    );
    const spec = await loadSpec(bundledPath);

    const domainConfig = {
      name: domain,
      specPath: path.join(this.config.paths.openApiDir, `${domain}.yaml`),
      bundledPath,
      outputDir: path.join(this.config.paths.coreOutputDir, domain),
      enabled: true,
    };

    const context = createContext(this.config, domainConfig, this.logger, spec);
    const generator = new ConverterGenerator();

    if (this.options.clean) {
      await generator.clean(context);
    }

    await generator.generate(context);
  }

  /**
   * Step 8: Validate Build (optional)
   */
  async validateBuild(): Promise<void> {
    if (this.options.noBuild) {
      this.logger.warn("Build validation skipped (--no-build)");
      return;
    }

    this.logger.step("Validating build");

    try {
      const cmd = "pnpm --filter=@quub/core build";
      await execAsync(cmd, { cwd: this.config.paths.projectRoot });
      this.logger.success("✅ Build validation passed");
    } catch (error) {
      throw new Error(`Build validation failed: ${error}`);
    }
  }

  /**
   * Print pipeline execution summary
   */
  private printSummary(result: PipelineResult): void {
    this.logger.header("Pipeline Summary");

    this.logger.info(`Total Duration: ${result.totalDuration}ms`);
    this.logger.info(`Domains Processed: ${result.domainsProcessed}`);
    this.logger.info(`Domains Succeeded: ${result.domainsSucceeded}`);
    this.logger.info(`Domains Failed: ${result.domainsFailed}`);

    if (result.errors.length > 0) {
      this.logger.error("\nErrors:");
      result.errors.forEach((error) => {
        this.logger.error(`  - ${error}`);
      });
    }

    // Step breakdown
    const stepStats = new Map<
      string,
      { total: number; success: number; duration: number }
    >();

    for (const step of result.steps) {
      const stats = stepStats.get(step.step) || {
        total: 0,
        success: 0,
        duration: 0,
      };
      stats.total++;
      if (step.success) stats.success++;
      stats.duration += step.duration;
      stepStats.set(step.step, stats);
    }

    this.logger.info("\nStep Breakdown:");
    for (const [step, stats] of stepStats.entries()) {
      const avgDuration = Math.round(stats.duration / stats.total);
      this.logger.info(
        `  ${step}: ${stats.success}/${stats.total} succeeded (avg ${avgDuration}ms)`
      );
    }

    if (result.success) {
      this.logger.success("\n✅ Pipeline completed successfully");
    } else {
      this.logger.error("\n❌ Pipeline completed with errors");
    }
  }
}

/**
 * Create and execute pipeline
 */
export async function runPipeline(
  options: PipelineOptions
): Promise<PipelineResult> {
  const pipeline = new Pipeline(options);
  const result = await pipeline.execute();

  // Optionally validate build
  if (!options.noBuild) {
    await pipeline.validateBuild();
  }

  return result;
}
