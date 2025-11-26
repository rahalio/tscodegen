# Repository Generator

TypeScript implementation of the repository interface generator for the CoreGen library.

## Overview

The `RepositoryGenerator` creates repository interfaces from OpenAPI operations. It:

- Extracts operations from bundled OpenAPI specs
- Groups operations by resource (with singularization)
- Detects CRUD operations (create, update, list, get, delete)
- Detects action operations (approve, reject, cancel, etc.)
- Validates entity types exist in the spec
- Generates TypeScript repository interfaces
- Supports multiple repository base types

## Features

### Resource Grouping

Operations are grouped by resource name, automatically singularized:

```yaml
# OpenAPI operationIds
createMarket      → Market resource
updateMarket      → Market resource
listMarkets       → Market resource (singularized)
getMarket         → Market resource
deleteMarket      → Market resource
```

### CRUD Detection

Automatically detects which CRUD operations exist for each resource:

- `create*` → hasCreate
- `update*` → hasUpdate
- `list*` → hasList
- `get*` → hasGet
- `delete*` / `cancel*` / `revoke*` → hasDelete

### Repository Base Types

Generates appropriate base interface based on operations:

- **CrudRepository** - Has create/update/delete operations
- **ReadRepository** - Only has list/get operations
- **ActionRepository** - Only has action operations (no CRUD)

### Action Operations

Supports action verbs beyond CRUD:

- `approve`, `reject`, `cancel`, `revoke`
- `upsert`, `publish`, `send`, `execute`
- `open`, `close`, `trigger`, `process`, `sync`

## Generated Code Pattern

```typescript
import type {
  ReadRepository,
  CrudRepository,
  ActionRepository,
  PaginationParams,
} from "../../shared/repositories/_base-repository.js";

import type {
  Market,
  CreateMarketInput,
  UpdateMarketInput,
  ListMarketsParams,
} from "../types.js";

/**
 * Market Repository Interface
 */
export interface MarketRepository
  extends CrudRepository<
    Market,
    CreateMarketInput,
    UpdateMarketInput,
    string,
    ListMarketsParams
  > {
  /** Delete Market */
  delete(orgId: string, id: string): Promise<void>;
}
```

## Configuration

```typescript
const generator = new RepositoryGenerator({
  includeJsDocs: true, // Add JSDoc comments
  validateEntityTypes: true, // Validate entities exist in spec
});
```

## Usage

### Programmatic

```typescript
import { RepositoryGenerator } from "@quub/coregen/generators";
import { createContext, loadSpec } from "@quub/coregen";

const spec = await loadSpec("./openapi/.bundled/exchange.json");
const context = createContext(config, domain, logger, spec);

const generator = new RepositoryGenerator({
  validateEntityTypes: true,
  includeJsDocs: true,
});

const result = await generator.generate(context);
console.log(`Generated ${result.files.length} repository files`);
```

### CLI

```bash
# Generate repositories for single domain
coregen generate repository exchange

# With verbose logging
coregen generate repository exchange --verbose
```

## Output Structure

```
packages/core/src/<domain>/repositories/
├── market-repository.ts       # MarketRepository interface
├── order-repository.ts        # OrderRepository interface
├── trade-repository.ts        # TradeRepository interface
└── index.ts                   # Barrel exports
```

## Entity Validation

The generator validates that entity types exist in the OpenAPI spec before generating repositories. It:

- Checks `components/schemas` for the entity type
- Skips response wrapper types (e.g., `*Response`)
- Skips shared types (e.g., `DataEnvelope`, `PagedDataEnvelope`)
- Only generates repositories for valid domain entities

## Type Resolution

Request body types are resolved from OpenAPI specs:

1. Check for `$ref` at requestBody level
2. Resolve requestBody reference
3. Extract schema from `application/json` content type
4. Resolve schema `$ref` to get type name

Falls back to conventional naming if not found:

- Create: `Create{Entity}Input`
- Update: `Update{Entity}Input`
- List params: `List{Entities}Params`

## Version History

- **v7.0.0** - TypeScript refactor, extends Generator base class
- **v6.2.0** - Spec-based operation extraction
- **v6.1.0** - Entity validation, improved type resolution
- **v6.0.0** - Action operations support

## Migration from v6.1.0

The TypeScript version maintains compatibility with the original MJS implementation:

```javascript
// OLD (v6.1.0 MJS)
node scripts/core/repository-generator-v6.1.0.mjs exchange

// NEW (v7.0.0 TypeScript)
coregen generate repository exchange
```

Key differences:

- ✅ Type-safe with full TypeScript support
- ✅ Extends Generator base class
- ✅ Comprehensive error handling
- ✅ Better logging with structured output
- ✅ Configuration through Zod schemas
- ✅ Consistent with Handler Generator patterns

## See Also

- [Generator Base Class](../core/generator.ts)
- [Handler Generator](../handler/handler-generator.ts)
- [OpenAPI Utilities](../../utils/openapi.ts)
- [String Utilities](../../utils/string.ts)
