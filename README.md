# @quub/coregen-generic

**Configurable OpenAPI code generation library - Generic version**

A fully configurable, project-agnostic code generation framework that transforms OpenAPI specifications into production-ready TypeScript code. This version is designed to be reusable across different projects via JSON configuration.

## Features

✅ **Fully Configurable** - All paths, domains, and generator options configurable via JSON
✅ **Project-Agnostic** - No hardcoded paths or project-specific assumptions
✅ **Type-Safe Configuration** - Zod-validated configuration schema
✅ **OpenAPI 3.x Support** - Full support for OpenAPI 3.0+ specifications
✅ **Multi-Generator Architecture** - Handlers, Repositories, Schemas, Types, Validators, Converters
✅ **CLI & Programmatic API** - Use as CLI tool or import as library
✅ **Flexible Path Resolution** - Supports relative and absolute paths

## Installation

```bash
npm install @quub/coregen-generic
# or
pnpm add @quub/coregen-generic
```

## Quick Start

1. **Create a configuration file** (`coregen.config.json`):

```json
{
  "projectName": "my-api-project",
  "paths": {
    "projectRoot": ".",
    "openApiDir": "./openapi",
    "bundledDir": "./openapi/.bundled",
    "outputBaseDir": "./src"
  },
  "domains": [
    {
      "name": "users",
      "enabled": true
    }
  ],
  "generators": {
    "handler": {
      "enabled": true,
      "outputSubdir": "handlers"
    }
  }
}
```

2. **Run the generator**:

```bash
npx coregen-generic generate --domain users
```

## Configuration

### Basic Configuration

```json
{
  "projectName": "my-project",
  "version": "1.0.0",
  "paths": {
    "projectRoot": ".",
    "openApiDir": "./openapi",
    "bundledDir": "./openapi/.bundled",
    "outputBaseDir": "./src"
  },
  "domains": [
    {
      "name": "users",
      "enabled": true
    }
  ]
}
```

### Advanced Configuration

See `coregen.config.example.json` for a complete example with all options.

### Configuration Schema

- **paths**: All directory paths (relative to `projectRoot` or absolute)
- **domains**: Array of domain configurations
- **generators**: Generator-specific options
- **pipeline**: Pipeline execution options
- **externalTools**: External tool commands (bundler, type generator, etc.)
- **logLevel**: Logging level (`debug`, `info`, `warn`, `error`)
- **verbose**: Enable verbose logging

## Usage

### CLI

```bash
# Generate code for a domain
coregen-generic generate --domain users --config coregen.config.json

# Run full pipeline
coregen-generic pipeline --domains all --config coregen.config.json

# Clean and regenerate
coregen-generic generate --domain users --clean
```

### Programmatic API

```typescript
import { loadConfig } from "@quub/coregen-generic";

const config = await loadConfig("./coregen.config.json");
// Use config to generate code
```

## Path Resolution

All paths in the configuration can be:
- **Relative**: Resolved relative to `projectRoot` (or config file directory)
- **Absolute**: Used as-is

Example:
```json
{
  "paths": {
    "projectRoot": "/absolute/path/to/project",
    "openApiDir": "./openapi",  // Relative to projectRoot
    "outputBaseDir": "/absolute/output/path"  // Absolute path
  }
}
```

## Domain Configuration

Each domain can have:
- **name**: Domain identifier
- **enabled**: Enable/disable domain
- **specPath**: Path to OpenAPI YAML (optional, defaults to `{openApiDir}/{name}.yaml`)
- **bundledPath**: Path to bundled JSON (optional, defaults to `{bundledDir}/{name}.json`)
- **outputDir**: Output directory (optional, defaults to `{outputBaseDir}/{name}`)
- **generators**: Domain-specific generator overrides

## Generator Options

Each generator type can be configured:

```json
{
  "generators": {
    "handler": {
      "enabled": true,
      "includeJsDocs": true,
      "namespaceExports": false,
      "outputSubdir": "handlers"
    },
    "repository": {
      "enabled": true,
      "validateEntityTypes": true,
      "outputSubdir": "repositories"
    }
  }
}
```

## Pipeline Options

```json
{
  "pipeline": {
    "clean": false,
    "validate": true,
    "skipBuild": false,
    "parallel": false,
    "failFast": true,
    "buildCommand": "npm run build",
    "buildPackages": []
  }
}
```

## External Tools

Configure external tools used in the pipeline:

```json
{
  "externalTools": {
    "bundler": {
      "command": "npx redocly bundle",
      "enabled": true
    },
    "typeGenerator": {
      "command": "npx openapi-typescript",
      "enabled": true
    },
    "validatorGenerator": {
      "command": "npx openapi-zod-client",
      "enabled": true
    }
  }
}
```

## Differences from Original .gencore

This generic version differs from the original `.gencore` in:

1. **Fully Configurable**: No hardcoded paths or assumptions
2. **JSON-Driven**: All configuration via JSON file
3. **Project-Agnostic**: Can be used in any project structure
4. **Path Resolution**: Flexible relative/absolute path handling
5. **Domain Flexibility**: Each domain can override generator settings

## Development

```bash
# Install dependencies
pnpm install

# Build
pnpm build

# Watch mode
pnpm build:watch

# Type check
pnpm type-check
```

## License

MIT
