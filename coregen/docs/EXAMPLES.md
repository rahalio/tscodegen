# Examples

## Basic Usage

### Generate Handlers for Single Domain

```typescript
import {
  HandlerGenerator,
  createDefaultConfig,
  createContext,
  createLogger,
  loadSpec,
} from "@quub/coregen";

async function generateHandlers() {
  // Create logger
  const logger = createLogger({ level: "info", verbose: false });

  // Create configuration
  const config = createDefaultConfig({
    domain: "exchange",
  });

  // Create domain config
  const domain = {
    name: "exchange",
    specPath: "./openapi/exchange.yaml",
    bundledPath: "./openapi/.bundled/exchange.json",
    outputDir: "./packages/core/src/exchange",
    enabled: true,
  };

  // Load OpenAPI spec
  const spec = await loadSpec(domain.bundledPath);

  // Create context
  const context = createContext(config, domain, logger, spec);

  // Create and run generator
  const generator = new HandlerGenerator({
    includeRepositories: true,
    includeValidation: true,
    includeConverters: true,
  });

  const result = await generator.generate(context);

  if (result.success) {
    console.log(`✅ Generated ${result.filesGenerated.length} files`);
  } else {
    console.error("❌ Generation failed:", result.errors);
  }
}

generateHandlers().catch(console.error);
```

### Generate Repositories for Single Domain

```typescript
import {
  RepositoryGenerator,
  createDefaultConfig,
  createContext,
  createLogger,
  loadSpec,
} from "@quub/coregen";

async function generateRepositories() {
  // Create logger
  const logger = createLogger({ level: "info", verbose: false });

  // Create configuration
  const config = createDefaultConfig({
    domain: "exchange",
  });

  // Create domain config
  const domain = {
    name: "exchange",
    specPath: "./openapi/exchange.yaml",
    bundledPath: "./openapi/.bundled/exchange.json",
    outputDir: "./packages/core/src/exchange",
    enabled: true,
  };

  // Load OpenAPI spec
  const spec = await loadSpec(domain.bundledPath);

  // Create context
  const context = createContext(config, domain, logger, spec);

  // Create and run repository generator
  const generator = new RepositoryGenerator({
    validateEntityTypes: true,
    includeJsDocs: true,
  });

  const result = await generator.generate(context);

  if (result.success) {
    console.log(
      `✅ Generated ${result.filesGenerated.length} repository files`
    );
    console.log(
      "Repositories:",
      result.filesGenerated.map((f) => f.split("/").pop()).join(", ")
    );
  } else {
    console.error("❌ Generation failed:", result.errors);
  }
}

generateRepositories().catch(console.error);
```

### Generate Multiple Domains

```typescript
import {
  HandlerGenerator,
  createDefaultConfig,
  createContext,
  createLogger,
  loadSpec,
} from "@quub/coregen";

const DOMAINS = ["auth", "exchange", "governance", "treasury"];

async function generateAll() {
  const logger = createLogger({ level: "info" });
  const config = createDefaultConfig();

  for (const domainName of DOMAINS) {
    logger.step(`Generating ${domainName}`);

    const domain = {
      name: domainName,
      specPath: `./openapi/${domainName}.yaml`,
      bundledPath: `./openapi/.bundled/${domainName}.json`,
      outputDir: `./packages/core/src/${domainName}`,
      enabled: true,
    };

    const spec = await loadSpec(domain.bundledPath);
    const context = createContext(config, domain, logger, spec);

    const generator = new HandlerGenerator();
    const result = await generator.generate(context);

    if (result.success) {
      logger.success(`${domainName}: ${result.filesGenerated.length} files`);
    } else {
      logger.error(`${domainName}: Failed`, result.errors.join(", "));
    }
  }
}

generateAll().catch(console.error);
```

## Advanced Usage

### Custom Generator with Hooks

```typescript
import {
  Generator,
  type GenerateResult,
  type GenerationContext,
} from "@quub/coregen";

class CustomGenerator extends Generator {
  readonly type = "custom";
  readonly name = "Custom Generator";
  readonly version = "v1.0.0";

  // Pre-generation hook
  protected async beforeGenerate(context: GenerationContext): Promise<void> {
    context.logger.info("Running pre-generation checks...");

    // Custom validation
    if (!context.spec) {
      throw new Error("No spec loaded");
    }

    // Store state for later use
    context.state.set("startTime", Date.now());
  }

  // Main generation logic
  protected async generateCode(
    context: GenerationContext
  ): Promise<GenerateResult> {
    const files: string[] = [];
    const warnings: string[] = [];

    // Your generation logic here
    context.logger.debug("Generating custom code...");

    return { files, warnings };
  }

  // Post-generation hook
  protected async afterGenerate(context: GenerationContext): Promise<void> {
    const startTime = context.state.get<number>("startTime");
    const duration = Date.now() - (startTime ?? 0);

    context.logger.success(`Generation completed in ${duration}ms`);
  }
}
```

### Pipeline Orchestration

```typescript
import {
  HandlerGenerator,
  RepositoryGenerator,
  SchemaGenerator,
  createDefaultConfig,
  createContext,
  createLogger,
  loadSpec,
} from "@quub/coregen";

async function runPipeline(domainName: string) {
  const logger = createLogger({ level: "info", verbose: true });
  const config = createDefaultConfig({ domain: domainName });

  const domain = {
    name: domainName,
    specPath: `./openapi/${domainName}.yaml`,
    bundledPath: `./openapi/.bundled/${domainName}.json`,
    outputDir: `./packages/core/src/${domainName}`,
    enabled: true,
  };

  const spec = await loadSpec(domain.bundledPath);
  const context = createContext(config, domain, logger, spec);

  // Run generators in sequence
  const generators = [
    new SchemaGenerator(),
    new RepositoryGenerator(),
    new HandlerGenerator(),
  ];

  const results = [];

  for (const generator of generators) {
    logger.header(generator.name);

    const result = await generator.generate(context);
    results.push(result);

    if (!result.success) {
      logger.error("Pipeline failed", result.errors.join(", "));
      break;
    }
  }

  // Summary
  const totalFiles = results.reduce(
    (sum, r) => sum + r.filesGenerated.length,
    0
  );
  logger.success(`Pipeline complete: ${totalFiles} files generated`);
}

runPipeline("exchange").catch(console.error);
```

### Error Handling

```typescript
import {
  HandlerGenerator,
  createContext,
  isCoreGenError,
  formatError,
} from "@quub/coregen";

async function generateWithErrorHandling() {
  try {
    const generator = new HandlerGenerator();
    const context = createTestContext();

    const result = await generator.generate(context);

    if (!result.success) {
      // Handle generation errors
      for (const error of result.errors) {
        console.error("Generation error:", error);
      }
    }

    if (result.warnings.length > 0) {
      // Handle warnings
      for (const warning of result.warnings) {
        console.warn("Warning:", warning);
      }
    }
  } catch (error) {
    if (isCoreGenError(error)) {
      // Handle CoreGen-specific errors
      console.error("CoreGen error:", formatError(error));
      console.error("Error code:", error.code);
    } else {
      // Handle other errors
      console.error("Unexpected error:", error);
    }
  }
}
```

## CLI Usage

### Basic Commands

```bash
# Generate handlers for single domain
coregen generate --domain exchange --type handler

# Generate all for domain
coregen generate --domain exchange --type all

# Clean before generation
coregen generate --domain exchange --clean

# Verbose output
coregen generate --domain exchange --verbose

# Debug logging
coregen generate --domain exchange --log-level debug
```

### Pipeline Commands

```bash
# Run full pipeline for single domain
coregen pipeline --domain exchange

# Run full pipeline for all domains
coregen pipeline --domain all

# Clean before pipeline
coregen pipeline --domain all --clean

# Skip build validation
coregen pipeline --domain all --no-build
```

## Testing Examples

### Unit Test

```typescript
import { describe, it, expect } from "vitest";
import {
  pascalCase,
  camelCase,
  extractResourceFromOperationId,
} from "@quub/coregen";

describe("String utilities", () => {
  describe("pascalCase", () => {
    it("converts kebab-case to PascalCase", () => {
      expect(pascalCase("hello-world")).toBe("HelloWorld");
    });

    it("converts snake_case to PascalCase", () => {
      expect(pascalCase("hello_world")).toBe("HelloWorld");
    });
  });

  describe("extractResourceFromOperationId", () => {
    it("extracts resource from operationId", () => {
      const result = extractResourceFromOperationId("listMarkets");
      expect(result).toEqual({ resource: "Market", verb: "list" });
    });

    it("singularizes plural resources", () => {
      const result = extractResourceFromOperationId("getOrders");
      expect(result).toEqual({ resource: "Order", verb: "get" });
    });
  });
});
```

### Integration Test

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import { HandlerGenerator } from "@quub/coregen";
import { createTestContext } from "../helpers/test-utils.js";

describe("HandlerGenerator integration", () => {
  let generator: HandlerGenerator;

  beforeEach(() => {
    generator = new HandlerGenerator({
      includeRepositories: true,
      includeValidation: true,
    });
  });

  it("generates handler files for all operations", async () => {
    const context = createTestContext("exchange");
    const result = await generator.generate(context);

    expect(result.success).toBe(true);
    expect(result.filesGenerated.length).toBeGreaterThan(0);
    expect(result.errors).toHaveLength(0);
  });

  it("groups operations by resource", async () => {
    const context = createTestContext("exchange");
    const result = await generator.generate(context);

    // Check that files are organized by resource
    const files = result.filesGenerated;
    expect(files.some((f) => f.includes("/markets/"))).toBe(true);
    expect(files.some((f) => f.includes("/orders/"))).toBe(true);
  });
});
```
