/**
 * Generate command - generates code for a domain
 */

import { Command } from "commander";
import path from "path";
import { loadConfig } from "../../core/config.js";
import { createLogger } from "../../core/logger.js";
import { createContext } from "../../core/context.js";
import { loadSpec } from "../../utils/openapi.js";
import { ConfigError } from "../../core/errors.js";

export const generateCommand = new Command("generate")
  .description("Generate code for a domain")
  .option("-c, --config <path>", "Path to config file", "coregen.config.json")
  .option("-d, --domain <name>", "Domain name to generate")
  .option(
    "-t, --type <type>",
    "Generator type (handler|repository|schema|types|validator|converter|all)",
    "all"
  )
  .option("--clean", "Clean output directory before generation", false)
  .option("--log-level <level>", "Log level (debug, info, warn, error)", "info")
  .option("--verbose", "Verbose logging", false)
  .action(async (options) => {
    const logger = createLogger({
      level: options.logLevel,
      verbose: options.verbose,
    });

    logger.header("CoreGen Generic - Code Generator");

    try {
      // Load configuration
      const configPath = path.isAbsolute(options.config)
        ? options.config
        : path.resolve(process.cwd(), options.config);

      logger.info(`Loading configuration from: ${configPath}`);
      const config = await loadConfig(configPath);

      // Override log level if provided
      if (options.logLevel) {
        config.logLevel = options.logLevel;
      }
      if (options.verbose !== undefined) {
        config.verbose = options.verbose;
      }

      // Find domain
      const domainName = options.domain;
      if (!domainName) {
        throw new ConfigError("Domain name is required. Use --domain <name>");
      }

      const domain = config.domains.find((d) => d.name === domainName);
      if (!domain) {
        throw new ConfigError(
          `Domain '${domainName}' not found in configuration. Available domains: ${config.domains
            .map((d) => d.name)
            .join(", ")}`
        );
      }

      if (!domain.enabled) {
        logger.warn(`Domain '${domainName}' is disabled in configuration`);
        return;
      }

      logger.step(`Generating code for domain: ${domainName}`);

      // Load spec
      logger.info("Loading OpenAPI spec...");
      const spec = await loadSpec(domain.bundledPath || domain.specPath || "");

      logger.success(`Loaded spec: ${spec.info.title} v${spec.info.version}`);

      // Create context
      createContext(config, domain, logger, spec);

      // TODO: Instantiate and run generator based on type
      logger.info(`Generator type: ${options.type}`);
      logger.warn(
        "Generator implementation pending - this is a config-driven scaffold"
      );

      logger.success("Generation completed (scaffold)");
    } catch (error) {
      logger.error("Generation failed", error);
      process.exit(1);
    }
  });
