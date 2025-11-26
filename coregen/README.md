# @quub/coregen

**Production-grade OpenAPI code generation library for TypeScript**

A comprehensive, type-safe, and extensible code generation framework that transforms OpenAPI specifications into production-ready TypeScript code.

## Features

✅ **Fully Type-Safe** - Built with TypeScript, leveraging strict mode for maximum safety
✅ **OpenAPI 3.x Support** - Full support for OpenAPI 3.0+ specifications
✅ **Multi-Generator Architecture** - Handlers, Repositories, Schemas, Types, Validators, Converters
✅ **Plugin System** - Extensible generator architecture with custom plugins
✅ **Smart Naming** - Intelligent resource extraction and naming conventions
✅ **Multi-Tenant Ready** - Built-in support for organization-scoped resources
✅ **Deterministic Output** - Reproducible code generation with timestamps
✅ **CLI & Programmatic API** - Use as CLI tool or import as library
✅ **Zero Drift** - Ensures generated code stays in sync with OpenAPI specs

## Architecture

```
.coregenlibrary/
├── src/
│   ├── core/               # Core abstractions and base classes
│   │   ├── generator.ts    # Base Generator class
│   │   ├── context.ts      # Generation context
│   │   ├── config.ts       # Configuration schemas
│   │   ├── logger.ts       # Structured logging
│   │   └── errors.ts       # Custom error types
│   ├── generators/         # Concrete generators
│   │   ├── handler/        # Handler generator
│   │   ├── repository/     # Repository generator
│   │   ├── schema/         # Schema/DTO generator
│   │   ├── types/          # Types generator
│   │   ├── validator/      # Zod validator generator
│   │   ├── converter/      # Converter generator
│   │   └── index.ts        # Generator exports
│   ├── utils/              # Shared utilities
│   │   ├── string/         # String helpers (pascalCase, camelCase, etc.)
│   │   ├── file/           # File system utilities
│   │   ├── ast/            # AST manipulation helpers
│   │   ├── openapi/        # OpenAPI parsing utilities
│   │   └── validation/     # Schema validation helpers
│   ├── cli/                # CLI interface
│   │   ├── commands/       # CLI commands
│   │   ├── bin.ts          # CLI entry point
│   │   └── index.ts        # CLI exports
│   ├── pipeline/           # Pipeline orchestration
│   │   ├── orchestrator.ts # Pipeline coordinator
│   │   ├── stages.ts       # Pipeline stages
│   │   └── index.ts        # Pipeline exports
│   └── index.ts            # Main library entry point
├── tests/                  # Test suite
│   ├── unit/               # Unit tests
│   ├── integration/        # Integration tests
│   └── fixtures/           # Test fixtures
├── package.json
├── tsconfig.json
└── README.md
```

## Installation

```bash
pnpm add @quub/coregen
```

## Usage

### CLI

```bash
# Generate all domains
coregen generate --all

# Generate single domain
coregen generate --domain exchange

# Run full pipeline
coregen pipeline --domain all --clean

# Custom configuration
coregen generate --domain auth --config custom-config.json
```

### Programmatic API

```typescript
import { HandlerGenerator, RepositoryGenerator, Pipeline } from "@quub/coregen";

// Single generator
const handlerGen = new HandlerGenerator({
  domain: "exchange",
  bundledSpecPath: "./openapi/.bundled/exchange.json",
  outputDir: "./packages/core/src/exchange/handlers",
});

await handlerGen.generate();

// Full pipeline
const pipeline = new Pipeline({
  domains: ["exchange", "auth", "governance"],
  clean: true,
  validate: true,
});

await pipeline.run();
```

## Generator Types

### 1. Handler Generator

Generates business logic handlers from OpenAPI operations.

**Input:** OpenAPI bundled JSON
**Output:** TypeScript handler functions with proper signatures

```typescript
// Generated handler example
export async function createMarket(
  repo: MarketRepository,
  orgId: string,
  request: CreateMarketRequest
): Promise<CreateMarketResponse> {
  // Generated implementation
}
```

### 2. Repository Generator

Generates repository interfaces and base implementations.

**Input:** OpenAPI schemas + operations
**Output:** Repository interfaces with CRUD methods

```typescript
// Generated repository example
export interface MarketRepository
  extends CrudRepository<Market, CreateMarketInput, UpdateMarketInput> {
  findByOrgId(orgId: string): Promise<Market[]>;
}
```

### 3. Schema Generator

Generates DTOs and entity types from OpenAPI schemas.

**Input:** OpenAPI components/schemas
**Output:** TypeScript types and Zod schemas

### 4. Types Generator

Generates domain-specific types from OpenAPI types.

**Input:** Generated OpenAPI TypeScript types
**Output:** Clean, domain-specific type exports

### 5. Validator Generator

Generates Zod validators for request/response validation.

**Input:** OpenAPI schemas
**Output:** Zod schema validators

### 6. Converter Generator

Generates entity converters for DAO ↔ Domain mapping.

**Input:** Domain types
**Output:** Bidirectional converter functions

## Configuration

```typescript
interface CoreGenConfig {
  // Domain to generate
  domain: string | "all";

  // Paths
  openApiDir: string;
  bundledDir: string;
  outputDir: string;

  // Generator options
  generators: {
    handlers: boolean;
    repositories: boolean;
    schemas: boolean;
    types: boolean;
    validators: boolean;
    converters: boolean;
  };

  // Pipeline options
  clean: boolean;
  validate: boolean;
  skipBuild: boolean;

  // Logging
  logLevel: "debug" | "info" | "warn" | "error";
  verbose: boolean;
}
```

## Pipeline Flow

```
1. Bundle OpenAPI (YAML → JSON)
   ↓
2. Generate Zod Validators
   ↓
3. Generate TypeScript Types
   ↓
4. Generate Schemas & DTOs
   ↓
5. Generate Repositories
   ↓
6. Generate Handlers
   ↓
7. Generate Converters
   ↓
8. Generate Resource Mappings
   ↓
9. Validate Build
```

## Best Practices

1. **Always bundle specs first** - Ensure OpenAPI specs are bundled before generation
2. **Run full pipeline** - Use pipeline for complete code generation
3. **Validate builds** - Always run build validation after generation
4. **Version generators** - Track generator versions in generated files
5. **Review diffs** - Review generated code changes before committing

## Development

```bash
# Install dependencies
pnpm install

# Build library
pnpm build

# Watch mode
pnpm build:watch

# Run tests
pnpm test

# Type check
pnpm type-check
```

## License

MIT
