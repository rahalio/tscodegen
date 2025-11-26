/**
 * Config-driven configuration schema for code generation
 * This version is fully configurable via JSON and project-agnostic
 */

import { z } from "zod";
import path from "path";
import { fileExists, readJsonFile } from "../utils/file.js";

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
 * Domain configuration - fully configurable
 */
export const DomainConfigSchema = z.object({
  name: z.string().min(1),
  enabled: z.boolean().default(true),
  specPath: z.string().optional(), // Relative to openApiDir or absolute
  bundledPath: z.string().optional(), // Relative to bundledDir or absolute
  outputDir: z.string().optional(), // Relative to projectRoot or absolute
  generators: z
    .object({
      handler: z.boolean().default(true),
      repository: z.boolean().default(true),
      schema: z.boolean().default(true),
      types: z.boolean().default(true),
      validator: z.boolean().default(true),
      converter: z.boolean().default(true),
    })
    .optional(),
});
export type DomainConfig = z.infer<typeof DomainConfigSchema>;

/**
 * Generator-specific options - fully configurable
 */
export const GeneratorOptionsSchema = z.object({
  handler: z
    .object({
      enabled: z.boolean().default(true),
      includeJsDocs: z.boolean().default(true),
      namespaceExports: z.boolean().default(false),
      customImports: z.array(z.string()).optional(),
      outputSubdir: z.string().optional(), // e.g., "handlers"
    })
    .optional(),
  repository: z
    .object({
      enabled: z.boolean().default(true),
      validateEntityTypes: z.boolean().default(true),
      outputSubdir: z.string().optional(), // e.g., "repositories"
    })
    .optional(),
  schema: z
    .object({
      enabled: z.boolean().default(true),
      includeValidation: z.boolean().default(true),
      outputSubdir: z.string().optional(), // e.g., "schemas"
    })
    .optional(),
  types: z
    .object({
      enabled: z.boolean().default(true),
      filterSharedTypes: z.boolean().default(true),
      outputSubdir: z.string().optional(), // e.g., "types"
    })
    .optional(),
  validator: z
    .object({
      enabled: z.boolean().default(true),
      outputSubdir: z.string().optional(), // e.g., "validators"
    })
    .optional(),
  converter: z
    .object({
      enabled: z.boolean().default(true),
      outputSubdir: z.string().optional(), // e.g., "converters"
    })
    .optional(),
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
  buildCommand: z.string().optional(), // e.g., "pnpm build" or "npm run build"
  buildPackages: z.array(z.string()).optional(), // Packages to build after generation
});
export type PipelineOptions = z.infer<typeof PipelineOptionsSchema>;

/**
 * Path configuration - all paths configurable
 */
export const PathConfigSchema = z.object({
  projectRoot: z.string(), // Base directory for all relative paths
  openApiDir: z.string(), // Directory containing OpenAPI YAML files
  bundledDir: z.string(), // Directory for bundled JSON files
  outputBaseDir: z.string(), // Base output directory
  // Optional domain-specific output directories
  handlerOutputDir: z.string().optional(),
  repositoryOutputDir: z.string().optional(),
  schemaOutputDir: z.string().optional(),
  typesOutputDir: z.string().optional(),
  validatorOutputDir: z.string().optional(),
  converterOutputDir: z.string().optional(),
});
export type PathConfig = z.infer<typeof PathConfigSchema>;

/**
 * External tool configuration
 */
export const ExternalToolsConfigSchema = z.object({
  bundler: z
    .object({
      command: z.string().default("npx redocly bundle"),
      enabled: z.boolean().default(true),
    })
    .optional(),
  typeGenerator: z
    .object({
      command: z.string().default("npx openapi-typescript"),
      enabled: z.boolean().default(true),
    })
    .optional(),
  validatorGenerator: z
    .object({
      command: z.string().default("npx openapi-zod-client"),
      enabled: z.boolean().default(true),
    })
    .optional(),
});
export type ExternalToolsConfig = z.infer<typeof ExternalToolsConfigSchema>;

/**
 * Main configuration schema - JSON-compatible
 */
export const CoreGenConfigSchema = z.object({
  // Project metadata
  projectName: z.string().optional(),
  version: z.string().optional(),

  // Paths - all configurable
  paths: PathConfigSchema,

  // Domains - array of domain configs
  domains: z.array(DomainConfigSchema).min(1),

  // Generator options
  generators: GeneratorOptionsSchema.optional(),

  // Pipeline options
  pipeline: PipelineOptionsSchema.optional(),

  // External tools configuration
  externalTools: ExternalToolsConfigSchema.optional(),

  // Logging
  logLevel: LogLevel.default("info"),
  verbose: z.boolean().default(false),

  // Git integration
  git: z
    .object({
      autoCommit: z.boolean().default(false),
      commitMessage: z.string().optional(),
    })
    .optional(),
});
export type CoreGenConfig = z.infer<typeof CoreGenConfigSchema>;

/**
 * Load configuration from JSON file
 */
export async function loadConfig(
  configPath: string
): Promise<CoreGenConfig> {
  const resolvedPath = path.isAbsolute(configPath)
    ? configPath
    : path.resolve(process.cwd(), configPath);

  if (!(await fileExists(resolvedPath))) {
    throw new Error(`Config file not found: ${resolvedPath}`);
  }

  // Load JSON file
  const configData = await readJsonFile<unknown>(resolvedPath);

  // Resolve relative paths
  const projectRoot = path.dirname(resolvedPath);
  const resolvedConfig = resolvePaths(configData, projectRoot);

  return CoreGenConfigSchema.parse(resolvedConfig);
}

/**
 * Resolve relative paths in config
 */
function resolvePaths(
  config: unknown,
  projectRoot: string
): CoreGenConfig {
  const parsed = config as Partial<CoreGenConfig>;

  // Resolve project root if not absolute
  const resolvedProjectRoot = parsed.paths?.projectRoot
    ? path.isAbsolute(parsed.paths.projectRoot)
      ? parsed.paths.projectRoot
      : path.resolve(projectRoot, parsed.paths.projectRoot)
    : projectRoot;

  // Resolve all paths relative to project root
  const resolvedPaths: PathConfig = {
    projectRoot: resolvedProjectRoot,
    openApiDir: resolvePath(
      parsed.paths?.openApiDir || "./openapi",
      resolvedProjectRoot
    ),
    bundledDir: resolvePath(
      parsed.paths?.bundledDir || "./openapi/.bundled",
      resolvedProjectRoot
    ),
    outputBaseDir: resolvePath(
      parsed.paths?.outputBaseDir || "./src",
      resolvedProjectRoot
    ),
    handlerOutputDir: parsed.paths?.handlerOutputDir
      ? resolvePath(parsed.paths.handlerOutputDir, resolvedProjectRoot)
      : undefined,
    repositoryOutputDir: parsed.paths?.repositoryOutputDir
      ? resolvePath(parsed.paths.repositoryOutputDir, resolvedProjectRoot)
      : undefined,
    schemaOutputDir: parsed.paths?.schemaOutputDir
      ? resolvePath(parsed.paths.schemaOutputDir, resolvedProjectRoot)
      : undefined,
    typesOutputDir: parsed.paths?.typesOutputDir
      ? resolvePath(parsed.paths.typesOutputDir, resolvedProjectRoot)
      : undefined,
    validatorOutputDir: parsed.paths?.validatorOutputDir
      ? resolvePath(parsed.paths.validatorOutputDir, resolvedProjectRoot)
      : undefined,
    converterOutputDir: parsed.paths?.converterOutputDir
      ? resolvePath(parsed.paths.converterOutputDir, resolvedProjectRoot)
      : undefined,
  };

  // Resolve domain paths
  const resolvedDomains = (parsed.domains || []).map((domain) => ({
    ...domain,
    specPath: domain.specPath
      ? resolvePath(domain.specPath, resolvedProjectRoot)
      : path.join(
          resolvedPaths.openApiDir,
          `${domain.name}.yaml`
        ),
    bundledPath: domain.bundledPath
      ? resolvePath(domain.bundledPath, resolvedProjectRoot)
      : path.join(resolvedPaths.bundledDir, `${domain.name}.json`),
    outputDir: domain.outputDir
      ? resolvePath(domain.outputDir, resolvedProjectRoot)
      : path.join(resolvedPaths.outputBaseDir, domain.name),
  }));

  return {
    ...parsed,
    paths: resolvedPaths,
    domains: resolvedDomains,
  } as CoreGenConfig;
}

/**
 * Resolve a path (relative or absolute)
 */
function resolvePath(
  pathStr: string,
  baseDir: string
): string {
  if (path.isAbsolute(pathStr)) {
    return pathStr;
  }
  return path.resolve(baseDir, pathStr);
}

/**
 * Create default configuration
 */
export function createDefaultConfig(
  overrides?: Partial<CoreGenConfig>
): CoreGenConfig {
  const projectRoot = process.cwd();

  return CoreGenConfigSchema.parse({
    paths: {
      projectRoot,
      openApiDir: path.join(projectRoot, "openapi"),
      bundledDir: path.join(projectRoot, "openapi", ".bundled"),
      outputBaseDir: path.join(projectRoot, "src"),
    },
    domains: [],
    generators: {},
    pipeline: {},
    logLevel: "info",
    verbose: false,
    ...overrides,
  });
}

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
