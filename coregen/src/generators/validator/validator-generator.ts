/**
 * Validator Generator
 *
 * Generates Zod validators from OpenAPI specifications using openapi-zod-client.
 * Creates validation schemas for request/response validation in routes.
 *
 * Features:
 * - Wraps openapi-zod-client CLI tool
 * - Generates comprehensive Zod schemas
 * - Adds generation metadata
 * - Clean directory management
 *
 * Based on: validator-generator-v1.0.0.mjs
 */

import { Generator, GenerateResult } from "../../core/generator.js";
import { GenerationContext } from "../../core/context.js";
import {
  writeFile,
  cleanDirectory,
  ensureDirectory,
} from "../../utils/file.js";
import { exec } from "child_process";
import { promisify } from "util";
import path from "path";
import fs from "fs/promises";

const execAsync = promisify(exec);
const VERSION = "v2.0.0";

/**
 * Validator Generator Configuration
 */
export interface ValidatorGeneratorConfig {
  baseUrl?: string;
}

/**
 * Validator Generator
 *
 * Generates Zod validation schemas from OpenAPI specs using openapi-zod-client
 */
export class ValidatorGenerator extends Generator {
  readonly type = "validator" as const;
  readonly name = "Validator Generator";
  readonly version = VERSION;

  protected async validateConfig(
    _config: ValidatorGeneratorConfig,
    context: GenerationContext
  ): Promise<void> {
    // Check if bundled spec exists
    const bundledPath = path.join(
      context.config.paths.bundledDir,
      `${context.domain.name}.json`
    );

    try {
      await fs.access(bundledPath);
    } catch {
      throw new Error(
        `Bundled spec not found: ${bundledPath}. Run bundler first.`
      );
    }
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
    const bundledPath = path.join(
      context.config.paths.bundledDir,
      `${context.domain.name}.json`
    );

    const validatorsDir = path.join(
      context.config.paths.coreOutputDir,
      context.domain.name,
      "validators"
    );

    const validatorsFile = path.join(validatorsDir, "openapi-schemas-gen.ts");

    context.logger.debug(`Source: ${bundledPath}`);
    context.logger.debug(`Output: ${validatorsDir}`);

    // Clean and create validators directory
    await cleanDirectory(validatorsDir);
    await ensureDirectory(validatorsDir);

    // Determine base URL (default or from config)
    const generatorConfig = context.config.generators?.validators;
    const baseUrl =
      generatorConfig &&
      typeof generatorConfig === "object" &&
      "baseUrl" in generatorConfig
        ? (generatorConfig as ValidatorGeneratorConfig).baseUrl
        : undefined;
    const finalBaseUrl = baseUrl || "https://api.quub.exchange/v2";

    // Run openapi-zod-client
    const cmd = `npx openapi-zod-client "${bundledPath}" -o "${validatorsFile}" --baseUrl ${finalBaseUrl}`;

    context.logger.debug(`Running: ${cmd}`);

    try {
      const { stdout, stderr } = await execAsync(cmd, {
        cwd: context.config.paths.projectRoot,
      });

      if (stdout) {
        context.logger.debug(stdout);
      }

      if (stderr) {
        warnings.push(stderr);
        context.logger.warn(stderr);
      }
    } catch (error) {
      const err = error as {
        message: string;
        stdout?: string;
        stderr?: string;
      };
      context.logger.error(`openapi-zod-client failed: ${err.message}`);
      if (err.stdout) context.logger.debug(err.stdout);
      if (err.stderr) context.logger.error(err.stderr);
      throw new Error(`Validator generation failed: ${err.message}`);
    }

    // Verify file was created
    try {
      await fs.access(validatorsFile);
    } catch {
      throw new Error(`Validator file not created: ${validatorsFile}`);
    }

    // Post-process: Add generation metadata header
    const timestamp = new Date().toISOString();
    const originalContent = await fs.readFile(validatorsFile, "utf8");

    const header = `/**
 * AUTO-GENERATED VALIDATORS — DO NOT EDIT
 *
 * Generator: validator-generator ${VERSION}
 * Tool: openapi-zod-client (via npx)
 * Generated: ${timestamp}
 * Source: openapi/.bundled/${context.domain.name}.json
 */

`;

    const updatedContent = header + originalContent;
    await writeFile(validatorsFile, updatedContent);

    files.push(validatorsFile);

    context.logger.success(
      `Generated validators: packages/core/src/${context.domain.name}/validators/openapi-schemas-gen.ts`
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
