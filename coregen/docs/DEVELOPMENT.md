# @quub/coregen - Development Guide

## Architecture Overview

CoreGen is built with a layered architecture:

```
┌─────────────────────────────────────┐
│           CLI Layer                 │  ← User interface
├─────────────────────────────────────┤
│       Pipeline Orchestration        │  ← Coordinates generators
├─────────────────────────────────────┤
│         Generators Layer            │  ← Code generation logic
├─────────────────────────────────────┤
│         Utilities Layer             │  ← Shared helpers
├─────────────────────────────────────┤
│          Core Layer                 │  ← Base abstractions
└─────────────────────────────────────┘
```

### Core Layer (`src/core/`)

The core layer provides fundamental abstractions:

- **Generator**: Base class for all generators
- **Context**: Shared state and configuration
- **Config**: Type-safe configuration schemas
- **Logger**: Structured logging with levels
- **Errors**: Custom error types

### Utilities Layer (`src/utils/`)

Reusable utilities:

- **String**: Case conversion, pluralization, resource extraction
- **File**: File system operations with error handling
- **OpenAPI**: Spec parsing and introspection

### Generators Layer (`src/generators/`)

Concrete generator implementations:

- **Handler Generator**: Business logic handlers
- **Repository Generator**: Repository interfaces
- **Schema Generator**: DTOs and entities
- **Types Generator**: TypeScript types
- **Validator Generator**: Zod validators
- **Converter Generator**: Entity converters

### CLI Layer (`src/cli/`)

Command-line interface:

- **generate**: Single generator execution
- **pipeline**: Full pipeline orchestration

## Creating a New Generator

1. **Create generator class**:

```typescript
// src/generators/my-generator/my-generator.ts
import { Generator, type GenerateResult } from "../../core/generator.js";
import type { GenerationContext } from "../../core/context.js";

export class MyGenerator extends Generator {
  readonly type = "my-generator";
  readonly name = "My Generator";
  readonly version = "v1.0.0";

  async validate(context: GenerationContext): Promise<boolean> {
    // Validate prerequisites
    return true;
  }

  protected async generateCode(
    context: GenerationContext
  ): Promise<GenerateResult> {
    const files: string[] = [];
    const warnings: string[] = [];

    // Generate code
    // ...

    return { files, warnings };
  }
}
```

2. **Export from index**:

```typescript
// src/generators/my-generator/index.ts
export * from "./my-generator.js";

// src/generators/index.ts
export * from "./my-generator/index.js";
```

3. **Use in CLI**:

```typescript
// src/cli/commands/generate.ts
import { MyGenerator } from "../../generators/index.js";

// In action handler:
const generator = new MyGenerator();
await generator.generate(context);
```

## Generator Lifecycle

Every generator follows this lifecycle:

```
1. validate()       ← Check prerequisites
2. beforeGenerate() ← Pre-generation hook
3. generateCode()   ← Main generation logic
4. afterGenerate()  ← Post-generation hook
```

## Best Practices

### Type Safety

- Use strict TypeScript settings
- Define proper interfaces for configurations
- Use Zod for runtime validation
- Avoid `any` types

### Error Handling

- Use custom error types from `core/errors.ts`
- Wrap file operations in try-catch
- Provide meaningful error messages
- Include context in errors

### Logging

- Use structured logger from context
- Log at appropriate levels (debug, info, warn, error)
- Use `step()` for major operations
- Use `header()` for sections

### File Operations

- Use utilities from `utils/file.ts`
- Always ensure directories exist
- Handle file system errors gracefully
- Use atomic writes when possible

### Code Generation

- Use helper functions from `utils/string.ts`
- Generate proper headers with metadata
- Follow consistent naming conventions
- Generate deterministic output

## Testing

### Unit Tests

Test individual functions and utilities:

```typescript
// tests/unit/utils/string.test.ts
import { describe, it, expect } from "vitest";
import { pascalCase, camelCase } from "../../../src/utils/string.js";

describe("string utilities", () => {
  it("converts to PascalCase", () => {
    expect(pascalCase("hello-world")).toBe("HelloWorld");
  });

  it("converts to camelCase", () => {
    expect(camelCase("hello-world")).toBe("helloWorld");
  });
});
```

### Integration Tests

Test generator end-to-end:

```typescript
// tests/integration/handler-generator.test.ts
import { describe, it, expect } from "vitest";
import { HandlerGenerator } from "../../src/generators/handler/index.js";
import { createContext } from "../../src/core/context.js";

describe("HandlerGenerator", () => {
  it("generates handler files", async () => {
    const generator = new HandlerGenerator();
    const context = createTestContext();

    const result = await generator.generate(context);

    expect(result.success).toBe(true);
    expect(result.filesGenerated.length).toBeGreaterThan(0);
  });
});
```

## Configuration

### Default Configuration

```typescript
import { createDefaultConfig } from "@quub/coregen";

const config = createDefaultConfig({
  domain: "exchange",
  logLevel: "info",
  verbose: false,
});
```

### Custom Configuration

```typescript
import { CoreGenConfigSchema } from "@quub/coregen";

const config = CoreGenConfigSchema.parse({
  domain: "exchange",
  paths: {
    projectRoot: "/path/to/project",
    openApiDir: "/path/to/specs",
    bundledDir: "/path/to/bundled",
    coreOutputDir: "/path/to/output",
  },
  generators: {
    handlers: true,
    repositories: true,
    schemas: true,
    types: true,
    validators: true,
    converters: true,
  },
  pipeline: {
    clean: false,
    validate: true,
    skipBuild: false,
  },
  logLevel: "debug",
  verbose: true,
});
```

## Debugging

### Enable Debug Logging

```bash
coregen generate --domain exchange --log-level debug --verbose
```

### Check Generated Files

```typescript
const result = await generator.generate(context);
console.log("Files generated:", result.filesGenerated);
console.log("Warnings:", result.warnings);
```

### Validate Context

```typescript
context.logger.debug("Context:", {
  domain: context.domain.name,
  specPath: context.metadata.sourcePath,
  outputPath: context.metadata.outputPath,
});
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes with tests
4. Run `pnpm test` and `pnpm type-check`
5. Submit pull request

## Resources

- [OpenAPI Specification](https://swagger.io/specification/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Zod Documentation](https://zod.dev/)
- [Vitest Documentation](https://vitest.dev/)
