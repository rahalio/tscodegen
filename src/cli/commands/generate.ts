/**
 * Generate command - generates code for single domain
 */

import { Command } from "commander";
import { createLogger } from "../../core/logger.js";
import { createDefaultConfig } from "../../core/config.js";
import {
  HandlerGenerator,
  RepositoryGenerator,
  SchemaGenerator,
  TypesGenerator,
  ValidatorGenerator,
  ConverterGenerator,
} from "../../generators/index.js";
import { loadSpec } from "../../utils/openapi.js";
import { createContext } from "../../core/context.js";
import path from "path";

export const generateCommand = new Command("generate")
  .description("Generate code for a domain")
  .option("-d, --domain <domain>", "Domain name to generate", "all")
  .option(
    "-t, --type <type>",
    "Generator type (handler, repository, schema, types, validators, converter)",
    "all"
  )
  .option("-c, --clean", "Clean output directory before generation", false)
  .option("-v, --verbose", "Verbose output", false)
  .option("--log-level <level>", "Log level (debug, info, warn, error)", "info")
  .action(async (options) => {
    const logger = createLogger({
      level: options.logLevel,
      verbose: options.verbose,
    });

    logger.header("CoreGen - Code Generator");

    try {
      const config = createDefaultConfig({
        domain: options.domain,
        logLevel: options.logLevel,
        verbose: options.verbose,
      });

      const domain = {
        name: options.domain,
        specPath: path.join(config.paths.openApiDir, `${options.domain}.yaml`),
        bundledPath: path.join(
          config.paths.bundledDir,
          `${options.domain}.json`
        ),
        outputDir: path.join(config.paths.coreOutputDir, options.domain),
        enabled: true,
      };

      logger.step(`Generating code for domain: ${options.domain}`);

      // Load spec
      logger.info("Loading OpenAPI spec...");
      const spec = await loadSpec(domain.bundledPath);
      logger.success(`Loaded spec: ${spec.info.title} v${spec.info.version}`);

      // Create context
      const context = createContext(config, domain, logger, spec);

      // Run generator
      let generator;
      switch (options.type) {
        case "handler":
          generator = new HandlerGenerator();
          break;
        case "repository":
          generator = new RepositoryGenerator();
          break;
        case "schema":
          generator = new SchemaGenerator();
          break;
        case "types":
          generator = new TypesGenerator();
          break;
        case "validators":
          generator = new ValidatorGenerator();
          break;
        case "converter":
          generator = new ConverterGenerator();
          break;
        case "all":
          generator = new HandlerGenerator();
          break;
        default:
          throw new Error(`Unknown generator type: ${options.type}`);
      }

      if (options.clean) {
        logger.info("Cleaning output directory...");
        await generator.clean(context);
      }

      const result = await generator.generate(context);

      if (result.success) {
        logger.success(
          `Generated ${result.filesGenerated.length} files in ${result.duration}ms`
        );

        if (result.warnings.length > 0) {
          logger.warn(`${result.warnings.length} warnings:`);
          result.warnings.forEach((w: string) => logger.warn(`  - ${w}`));
        }
      } else {
        logger.error("Generation failed");
        result.errors.forEach((e: string) => logger.error(`  - ${e}`));
        process.exit(1);
      }
    } catch (error) {
      logger.error("Generation failed", error);
      process.exit(1);
    }
  });
