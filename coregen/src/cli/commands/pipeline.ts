/**
 * Pipeline command - runs full code generation pipeline
 */

import { Command } from "commander";
import { createLogger } from "../../core/logger.js";
import { runPipeline, PipelineOptions } from "../../pipeline/index.js";

/**
 * All available domains
 */
const ALL_DOMAINS = [
  "auth",
  "blockchain",
  "business-intelligence",
  "compliance",
  "custodian",
  "e-documents",
  "escrow",
  "events",
  "exchange",
  "fees-billing",
  "fiat-banking",
  "gateway",
  "governance",
  "identity",
  "market-oracles",
  "marketplace",
  "notifications",
  "observability",
  "pricing-refdata",
  "primary-market",
  "risk-limits",
  "sandbox",
  "settlements",
  "tenancy-trust",
  "transfer-agent",
  "treasury",
];

export const pipelineCommand = new Command("pipeline")
  .description("Run full code generation pipeline")
  .option("-d, --domains <domains...>", "Domains to process (or 'all')", [
    "all",
  ])
  .option("-c, --clean", "Clean output directories", false)
  .option("--no-build", "Skip build validation", false)
  .option("-v, --verbose", "Verbose output", false)
  .option("--log-level <level>", "Log level (debug, info, warn, error)", "info")
  .option("--rollback", "Rollback on first failure", false)
  .action(async (options) => {
    const logger = createLogger({
      level: options.logLevel,
      verbose: options.verbose,
    });

    logger.header("CoreGen - Pipeline Orchestrator");

    try {
      // Resolve domains
      let domains: string[];
      if (options.domains.includes("all") || options.domains[0] === "all") {
        domains = ALL_DOMAINS;
      } else {
        domains = options.domains;

        // Validate domains
        const invalidDomains = domains.filter(
          (d: string) => !ALL_DOMAINS.includes(d)
        );
        if (invalidDomains.length > 0) {
          logger.error(`Invalid domains: ${invalidDomains.join(", ")}`);
          logger.info(`Valid domains: ${ALL_DOMAINS.join(", ")}`);
          process.exit(1);
        }
      }

      const pipelineOptions: PipelineOptions = {
        domains,
        clean: options.clean,
        noBuild: !options.build,
        verbose: options.verbose,
        logLevel: options.logLevel,
        rollback: options.rollback,
      };

      // Run pipeline
      const result = await runPipeline(pipelineOptions);

      // Exit with appropriate code
      if (result.success) {
        logger.success("✅ Pipeline completed successfully");
        process.exit(0);
      } else {
        logger.error("❌ Pipeline completed with errors");
        process.exit(1);
      }
    } catch (error) {
      logger.error("Pipeline failed", error);
      process.exit(1);
    }
  });
