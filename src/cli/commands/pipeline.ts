/**
 * Pipeline command - runs full generation pipeline
 */

import { Command } from "commander";
import path from "path";
import { loadConfig } from "../../core/config.js";
import { createLogger } from "../../core/logger.js";
import { ConfigError } from "../../core/errors.js";

export const pipelineCommand = new Command("pipeline")
  .description("Run full code generation pipeline")
  .option("-c, --config <path>", "Path to config file", "coregen.config.json")
  .option(
    "-d, --domains <domains>",
    "Comma-separated list of domains (or 'all')",
    "all"
  )
  .option("--clean", "Clean output directories before generation", false)
  .option("--no-build", "Skip build validation step", false)
  .option("--log-level <level>", "Log level (debug, info, warn, error)", "info")
  .option("--verbose", "Verbose logging", false)
  .action(async (options) => {
    const logger = createLogger({
      level: options.logLevel,
      verbose: options.verbose,
    });

    logger.header("CoreGen Generic - Pipeline");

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

      // Determine domains to process
      const domainsToProcess =
        options.domains === "all"
          ? config.domains.filter((d) => d.enabled)
          : options.domains
              .split(",")
              .map((name: string) => name.trim())
              .map((name: string) => {
                const domain = config.domains.find((d) => d.name === name);
                if (!domain) {
                  throw new ConfigError(
                    `Domain '${name}' not found in configuration. Available domains: ${config.domains
                      .map((d) => d.name)
                      .join(", ")}`
                  );
                }
                return domain;
              })
              .filter((d: any) => d.enabled);

      if (domainsToProcess.length === 0) {
        throw new ConfigError("No enabled domains found to process");
      }

      logger.info(`Processing ${domainsToProcess.length} domain(s)`);

      // TODO: Run pipeline for each domain
      for (const domain of domainsToProcess) {
        logger.step(`Processing domain: ${domain.name}`);
        logger.warn(
          "Pipeline implementation pending - this is a config-driven scaffold"
        );
      }

      logger.success("Pipeline completed (scaffold)");
    } catch (error) {
      logger.error("Pipeline failed", error);
      process.exit(1);
    }
  });
