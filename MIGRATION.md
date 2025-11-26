# Migration Guide: From .gencore to .gencore-generic

## Overview

`.gencore-generic` is a refactored, config-driven version of `.gencore` that can be used across different projects. The original `.gencore` remains intact and unchanged.

## Key Differences

### 1. Configuration-Driven

**Original (.gencore)**:
- Hardcoded paths in `createDefaultConfig()`
- Domain discovery from file system
- Project-specific assumptions

**Generic (.gencore-generic)**:
- All configuration via JSON file
- Explicit domain configuration
- No project-specific assumptions

### 2. Path Resolution

**Original**:
```typescript
// Hardcoded paths
openApiDir: `${projectRoot}/openapi`,
coreOutputDir: `${projectRoot}/packages/core/src`,
```

**Generic**:
```json
{
  "paths": {
    "projectRoot": ".",
    "openApiDir": "./openapi",
    "outputBaseDir": "./src"
  }
}
```

### 3. Domain Configuration

**Original**:
- Domains discovered from file system
- Single output directory structure

**Generic**:
- Domains explicitly configured in JSON
- Each domain can have custom paths and generator settings

## Migration Steps

### Step 1: Create Configuration File

Create `coregen.config.json` in your project root:

```json
{
  "projectName": "my-project",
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

### Step 2: Update CLI Usage

**Original**:
```bash
coregen generate --domain exchange
```

**Generic**:
```bash
coregen-generic generate --domain users --config coregen.config.json
```

### Step 3: Customize Paths

Adjust paths in `coregen.config.json` to match your project structure:

```json
{
  "paths": {
    "projectRoot": ".",
    "openApiDir": "./api-specs",
    "bundledDir": "./api-specs/bundled",
    "outputBaseDir": "./generated",
    "handlerOutputDir": "./generated/handlers",
    "repositoryOutputDir": "./generated/repositories"
  }
}
```

## Configuration Examples

### Minimal Configuration

```json
{
  "paths": {
    "projectRoot": ".",
    "openApiDir": "./openapi",
    "bundledDir": "./openapi/.bundled",
    "outputBaseDir": "./src"
  },
  "domains": [
    { "name": "users", "enabled": true }
  ]
}
```

### Full Configuration

See `coregen.config.example.json` for a complete example with all options.

## Benefits

1. **Reusability**: Use the same generator across multiple projects
2. **Flexibility**: Configure paths and options per project
3. **Maintainability**: Clear separation of configuration and code
4. **Portability**: Easy to share configuration templates

## When to Use Which

- **Use `.gencore`**: For the current quub.exchange project (already configured)
- **Use `.gencore-generic`**: For new projects or when you need different configurations

## Next Steps

1. Copy generator implementations from `.gencore/src/generators` to `.gencore-generic/src/generators`
2. Update generators to use config-driven paths
3. Test with a sample project
4. Document generator-specific options
