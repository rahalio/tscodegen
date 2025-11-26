/**
 * Core configuration schema for code generation
 */

import { z } from "zod";

/**
 * Log levels
 */
export const LogLevel = z.enum(["debug", "info", "warn", "error"]);
export type LogLevel = z.infer<typeof LogLevel>;

/**
 * Generator types
 */
export const GeneratorType = z.enum([
  "handler",
  "repository",
  "schema",
  "types",
  "validator",
  "converter",
]);
export type GeneratorType = z.infer<typeof GeneratorType>;

/**
 * Domain configuration
 */
export const DomainConfigSchema = z.object({
  name: z.string().min(1),
  specPath: z.string(),
  bundledPath: z.string(),
  outputDir: z.string(),
  enabled: z.boolean().default(true),
});
export type DomainConfig = z.infer<typeof DomainConfigSchema>;

/**
 * Generator-specific options
 */
export const GeneratorOptionsSchema = z.object({
  handlers: z.boolean().default(true),
  repositories: z.boolean().default(true),
  schemas: z.boolean().default(true),
  types: z.boolean().default(true),
  validators: z.boolean().default(true),
  converters: z.boolean().default(true),
});
export type GeneratorOptions = z.infer<typeof GeneratorOptionsSchema>;

/**
 * Pipeline options
 */
export const PipelineOptionsSchema = z.object({
  clean: z.boolean().default(false),
  validate: z.boolean().default(true),
  skipBuild: z.boolean().default(false),
  parallel: z.boolean().default(false),
  failFast: z.boolean().default(true),
});
export type PipelineOptions = z.infer<typeof PipelineOptionsSchema>;

/**
 * Path configuration
 */
export const PathConfigSchema = z.object({
  projectRoot: z.string(),
  openApiDir: z.string(),
  bundledDir: z.string(),
  coreOutputDir: z.string(),
  domainOutputDir: z.string().optional(),
  adaptersOutputDir: z.string().optional(),
});
export type PathConfig = z.infer<typeof PathConfigSchema>;

/**
 * Main CoreGen configuration
 */
export const CoreGenConfigSchema = z.object({
  // Domain selection
  domain: z.union([z.string(), z.literal("all")]),
  domains: z.array(DomainConfigSchema).optional(),

  // Paths
  paths: PathConfigSchema,

  // Generator options
  generators: GeneratorOptionsSchema.default({}),

  // Pipeline options
  pipeline: PipelineOptionsSchema.default({}),

  // Logging
  logLevel: LogLevel.default("info"),
  verbose: z.boolean().default(false),

  // Version tracking
  version: z.string().optional(),
  timestamp: z.string().optional(),
});
export type CoreGenConfig = z.infer<typeof CoreGenConfigSchema>;

/**
 * Generator-specific configuration
 */
export const GeneratorConfigSchema = z.object({
  type: GeneratorType,
  domain: z.string(),
  inputPath: z.string(),
  outputPath: z.string(),
  options: z.record(z.unknown()).optional(),
});
export type GeneratorConfig = z.infer<typeof GeneratorConfigSchema>;

/**
 * Generation result
 */
export const GenerationResultSchema = z.object({
  success: z.boolean(),
  generator: GeneratorType,
  domain: z.string(),
  filesGenerated: z.array(z.string()),
  errors: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
  duration: z.number(),
  timestamp: z.string(),
});
export type GenerationResult = z.infer<typeof GenerationResultSchema>;

/**
 * Pipeline result
 */
export const PipelineResultSchema = z.object({
  success: z.boolean(),
  totalDomains: z.number(),
  successfulDomains: z.number(),
  failedDomains: z.array(z.string()),
  results: z.array(GenerationResultSchema),
  duration: z.number(),
  timestamp: z.string(),
});
export type PipelineResult = z.infer<typeof PipelineResultSchema>;

/**
 * Default configuration factory
 */
export function createDefaultConfig(
  overrides?: Partial<CoreGenConfig>
): CoreGenConfig {
  const projectRoot = process.cwd();

  return CoreGenConfigSchema.parse({
    domain: "all",
    paths: {
      projectRoot,
      openApiDir: `${projectRoot}/openapi`,
      bundledDir: `${projectRoot}/openapi/.bundled`,
      coreOutputDir: `${projectRoot}/generated/output/core/src`,
      domainOutputDir: `${projectRoot}/generated/output/domain/src`,
      adaptersOutputDir: `${projectRoot}/generated/output/adapters/src`,
    },
    generators: {},
    pipeline: {},
    logLevel: "info",
    verbose: false,
    ...overrides,
  });
}
