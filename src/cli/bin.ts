#!/usr/bin/env node

/**
 * CoreGen Generic CLI entry point
 */

import { Command } from "commander";
import { generateCommand } from "./commands/generate.js";
import { pipelineCommand } from "./commands/pipeline.js";

const program = new Command();

program
  .name("coregen-generic")
  .description("Configurable OpenAPI code generation library")
  .version("1.0.0");

// Add commands
program.addCommand(generateCommand);
program.addCommand(pipelineCommand);

// Parse arguments
program.parse(process.argv);
