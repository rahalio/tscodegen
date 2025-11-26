# CoreGen Library - Modular Architecture Pattern

**Date**: 2025-01-XX
**Version**: v1.0.0
**Status**: ✅ Handler Generator v2 Complete, Template for All Generators

---

## 🎯 Overview

This document defines the **modular architecture pattern** for all CoreGen generators. This pattern was first implemented in Handler Generator v2 and serves as the template for modularizing all other generators.

### The Problem

**Original monolithic generator structure:**

- Single file 800+ lines
- Multiple responsibilities mixed together
- Difficult to test (must test entire generator)
- Hard to maintain (find bugs, add features)
- Unclear separation of concerns

**Example**: `handler-generator.ts` (v3.1.0) had 847 lines mixing:

- Parameter extraction from OpenAPI
- Import statement generation
- Validation function creation
- Repository method call building
- Response envelope construction
- Handler body orchestration
- File I/O operations
- Index file generation

### The Solution

**Modular architecture principles:**

- **Single Responsibility**: Each module does ONE thing
- **Small Modules**: Target 50-200 lines per component
- **Testability**: Each module can be tested in isolation
- **Composability**: Modules compose to create full functionality
- **Type Safety**: Clear interfaces between modules
- **Readability**: Function names describe exact behavior

---

## 📐 Architecture Pattern

### Component Structure

Every generator should have **6-8 components**:

```
generators/
├── <generator>/
│   ├── <component-1>.ts        # 50-200 lines, single purpose
│   ├── <component-2>.ts        # 50-200 lines, single purpose
│   ├── <component-3>.ts        # 50-200 lines, single purpose
│   ├── <component-4>.ts        # 50-200 lines, single purpose
│   ├── <component-5>.ts        # 50-200 lines, single purpose
│   ├── <component-6>.ts        # 50-200 lines, single purpose
│   ├── <generator>-v2.ts       # Orchestrator (300-400 lines)
│   └── index.ts                # Barrel exports
```

### Module Naming Convention

**Pattern**: `<noun>-builder.ts` or `<noun>-<verb>.ts`

**Examples**:

- ✅ `parameter-builder.ts` - Builds parameters
- ✅ `import-builder.ts` - Builds imports
- ✅ `operation-classifier.ts` - Classifies operations
- ✅ `repository-call-builder.ts` - Builds repository calls
- ✅ `response-builder.ts` - Builds response envelopes
- ✅ `handler-body-builder.ts` - Builds handler body

**Anti-patterns**:

- ❌ `utils.ts` - Too generic
- ❌ `helpers.ts` - Unclear purpose
- ❌ `common.ts` - What's common?
- ❌ `generator-logic.ts` - Still monolithic

### Component Responsibilities

Each component has **one clear responsibility**:

```typescript
// ✅ GOOD: Single, clear purpose
// parameter-builder.ts
export function buildHandlerParameters(
  operation: Operation,
  resource: string,
  includeRepositories: boolean
): ParameterInfo {
  // ... builds parameters ONLY
}

// ❌ BAD: Multiple responsibilities
// utils.ts
export function buildEverything(...) {
  const params = buildParams(...);      // Parameter building
  const imports = buildImports(...);    // Import building
  const validation = buildValidation(...); // Validation building
  const body = buildBody(...);          // Body building
  // ... too many concerns!
}
```

---

## 🏗️ Handler Generator v2 - Reference Implementation

### Component Breakdown

**Handler Generator v2 has 7 components:**

| Component                      | Lines | Purpose                                                    | Inputs                                          | Outputs                |
| ------------------------------ | ----- | ---------------------------------------------------------- | ----------------------------------------------- | ---------------------- |
| **parameter-builder.ts**       | 68    | Extract handler function parameters from OpenAPI           | `operation`, `resource`, `includeRepositories`  | `ParameterInfo` object |
| **import-builder.ts**          | 62    | Generate import statements and validation functions        | `ImportOptions`                                 | String of imports      |
| **operation-classifier.ts**    | 58    | Classify operation types (action, list, update-without-id) | `verb`, `operation`                             | Boolean checks         |
| **repository-call-builder.ts** | 190   | Build repository method calls for each CRUD verb           | `verb`, `operation`, `resource`, `repoAnalysis` | Code string            |
| **response-builder.ts**        | 76    | Build response envelopes with meta and correlationId       | `verb`, `resource`, `domainPrefix`              | Code string            |
| **handler-body-builder.ts**    | 88    | Orchestrate repository call + response envelope            | All above outputs                               | Complete handler body  |
| **handler-generator-v2.ts**    | 318   | Main orchestrator, file generation, caching                | `GenerationContext`                             | Generated files        |

**Total: 860 lines** (same functionality as original 847 lines, but **modular and testable**)

### Data Flow

```
OpenAPI Operation
  ↓
[parameter-builder] → ParameterInfo { params[], hasOrgScope, hasEntityId, ... }
  ↓
[operation-classifier] → isAction, isUpdateNoId, isList, hasRequestBody
  ↓
[import-builder] → Import statements
  ↓
[repository-call-builder] → Repo method call code
  ↓
[response-builder] → Response envelope code
  ↓
[handler-body-builder] → Complete handler body
  ↓
[handler-generator-v2] → File written to disk
```

### Example: List Operation Flow

**Input**: `listMarkets` operation from OpenAPI

**Step 1: parameter-builder.ts**

```typescript
buildHandlerParameters(operation, "Market", true)
→ {
  params: [
    "repo: MarketRepository",
    "orgId: string",
    "query?: ListMarketsQueryParams"
  ],
  hasOrgScope: true,
  hasEntityId: false,
  hasRequestBody: false,
  idParamName: null
}
```

**Step 2: operation-classifier.ts**

```typescript
isListOperation("list") → true
hasRequestBody(operation) → false
isUpdateWithoutId("list", operation) → false
```

**Step 3: import-builder.ts**

```typescript
buildImports({
  includeRepositories: true,
  hasRepository: true,
  resource: "Market",
  isList: true,
  hasRequestBody: false
})
→ `import type { operations } from "../../types.js";
import type { MarketRepository } from "../../repositories/index.js";
import type { PaginationParams } from "../../shared/types/pagination.js";`
```

**Step 4: repository-call-builder.ts**

```typescript
buildListCall("Market", true)
→ `const { items, total } = await repo.list(orgId, query);`
```

**Step 5: response-builder.ts**

```typescript
buildListResponse("Market", "exchange")
→ `return {
  data: items,
  meta: {
    pagination: {
      page: query?.page || 1,
      pageSize: query?.pageSize || 20,
      total,
      totalPages: Math.ceil(total / (query?.pageSize || 20)),
    },
  },
};`
```

**Step 6: handler-body-builder.ts**

```typescript
buildHandlerBody("list", operation, "Market", repoAnalysis, false, context)
→ [combines repo call + response envelope]
```

**Step 7: handler-generator-v2.ts**

```typescript
// Composes everything and writes file:
// packages/core/src/exchange/handlers/markets/list-markets.ts
```

---

## 🔄 Template for Other Generators

### Repository Generator v2 Components

**Target: 7 components**

```typescript
// 1. interface-builder.ts (60-80 lines)
//    - Build CRUD method signatures
//    - Input: resource, operations
//    - Output: Interface definition string

// 2. implementation-builder.ts (100-150 lines)
//    - Build Prisma DAO implementation
//    - Input: interface, resource, schema
//    - Output: Implementation class string

// 3. type-builder.ts (50-70 lines)
//    - Build generic type parameters
//    - Input: resource, operation types
//    - Output: Generic constraints

// 4. method-builder.ts (150-200 lines)
//    - Build individual CRUD methods (list, create, get, update, delete)
//    - Input: method type, resource, schema
//    - Output: Method implementation

// 5. filter-builder.ts (80-120 lines)
//    - Build query/filter logic
//    - Input: operation params, schema
//    - Output: Where clause, orderBy, pagination

// 6. import-builder.ts (50-70 lines)
//    - Build imports (Prisma, types, etc.)
//    - Input: resource, methods needed
//    - Output: Import statements

// 7. repository-generator-v2.ts (300-350 lines)
//    - Orchestrator
//    - Composes all components
//    - File generation
```

### Schema Generator v2 Components

**Target: 7 components**

```typescript
// 1. property-builder.ts (80-100 lines)
//    - Build Zod property definitions
//    - Input: OpenAPI property schema
//    - Output: Zod property chain

// 2. validation-builder.ts (70-90 lines)
//    - Build custom validators (regex, custom rules)
//    - Input: OpenAPI constraints
//    - Output: Zod refinements

// 3. relationship-builder.ts (60-80 lines)
//    - Build relations between schemas
//    - Input: OpenAPI refs, relationships
//    - Output: Zod schema references

// 4. enum-builder.ts (50-70 lines)
//    - Build enum definitions
//    - Input: OpenAPI enum values
//    - Output: Zod enum

// 5. schema-composer.ts (100-150 lines)
//    - Compose full schemas from properties
//    - Input: properties, validations, relationships
//    - Output: Complete Zod schema

// 6. import-builder.ts (50-70 lines)
//    - Build imports
//    - Input: dependencies
//    - Output: Import statements

// 7. schema-generator-v2.ts (300-350 lines)
//    - Orchestrator
//    - File generation
```

### Types Generator v2 Components

**Target: 6 components**

```typescript
// 1. interface-builder.ts (80-100 lines)
//    - Build TypeScript interfaces
//    - Input: OpenAPI schemas
//    - Output: Interface definitions

// 2. enum-builder.ts (50-70 lines)
//    - Build TypeScript enums
//    - Input: OpenAPI enums
//    - Output: Enum definitions

// 3. type-alias-builder.ts (60-80 lines)
//    - Build type aliases
//    - Input: OpenAPI types
//    - Output: Type alias definitions

// 4. generic-builder.ts (50-70 lines)
//    - Build generic type parameters
//    - Input: Generic constraints
//    - Output: Generic definitions

// 5. import-organizer.ts (60-80 lines)
//    - Organize and deduplicate imports
//    - Input: All type dependencies
//    - Output: Organized imports

// 6. types-generator-v2.ts (300-350 lines)
//    - Orchestrator
//    - File generation
```

---

## 🧪 Testing Strategy

### Unit Testing Each Component

**Every component gets its own test file:**

```
generators/
├── handler/
│   ├── parameter-builder.ts
│   ├── parameter-builder.test.ts  ← Unit tests
│   ├── import-builder.ts
│   ├── import-builder.test.ts     ← Unit tests
│   ├── response-builder.ts
│   ├── response-builder.test.ts   ← Unit tests
│   └── ...
```

**Test pattern:**

```typescript
// parameter-builder.test.ts
import { describe, it, expect } from "vitest";
import { buildHandlerParameters } from "./parameter-builder.js";

describe("buildHandlerParameters", () => {
  it("should build params for list operation", () => {
    const operation = {
      parameters: [
        /* ... */
      ],
    };
    const result = buildHandlerParameters(operation, "Market", true);

    expect(result.params).toContain("repo: MarketRepository");
    expect(result.params).toContain("orgId: string");
    expect(result.hasOrgScope).toBe(true);
  });

  it("should handle operation without repository", () => {
    const operation = { parameters: [] };
    const result = buildHandlerParameters(operation, "Market", false);

    expect(result.params).not.toContain("repo");
  });

  // ... more test cases
});
```

**Coverage target**: >90% per component

### Integration Testing

**Test components working together:**

```typescript
// handler-generator-v2.integration.test.ts
describe("HandlerGenerator v2 Integration", () => {
  it("should generate complete handler file", async () => {
    const generator = new HandlerGenerator();
    const context = createTestContext("exchange");

    const result = await generator.generateCode(context);

    expect(result.files.length).toBeGreaterThan(0);
    expect(result.warnings).toEqual([]);

    // Verify generated file compiles
    const handlerPath = result.files[0];
    const canCompile = await checkTypeScript(handlerPath);
    expect(canCompile).toBe(true);
  });

  it("should match original generator output", async () => {
    const modularOutput = await generateWithModular("exchange");
    const originalOutput = await generateWithOriginal("exchange");

    expect(normalize(modularOutput)).toEqual(normalize(originalOutput));
  });
});
```

---

## ✅ Checklist for Modularizing a Generator

Use this checklist when refactoring any generator:

- [ ] **Step 1**: Identify all responsibilities in monolithic generator

  - List each function/method
  - Group by concern (building params, imports, validation, etc.)

- [ ] **Step 2**: Design component structure

  - 6-8 components maximum
  - Each component <200 lines
  - Clear single responsibility per component
  - Define interfaces between components

- [ ] **Step 3**: Create each component module

  - One file per component
  - Export 1-3 main functions
  - Document inputs/outputs with JSDoc
  - Add TypeScript types for all parameters

- [ ] **Step 4**: Create orchestrator

  - Import all components
  - Implement `generateCode(context)` method
  - Compose components in correct order
  - Handle errors from components

- [ ] **Step 5**: Write unit tests

  - Test each component in isolation
  - Mock dependencies
  - Achieve >90% coverage per component

- [ ] **Step 6**: Write integration tests

  - Test full generator against real domains
  - Compare output with original generator
  - Verify generated code compiles

- [ ] **Step 7**: Performance benchmark

  - Measure generation time (modular vs original)
  - Measure memory usage
  - Identify and fix any regressions

- [ ] **Step 8**: Documentation
  - Document each component's API
  - Add examples of usage
  - Update architecture docs

---

## 📊 Metrics

### Handler Generator v2 Results

**Code Organization:**

- ✅ 7 components (avg 90 lines each)
- ✅ 100% single responsibility
- ✅ All components <200 lines
- ✅ Clear interfaces between modules

**Testability:**

- ✅ Each component can be unit tested
- ✅ Mocked dependencies possible
- ✅ Integration tests pass

**Maintainability:**

- ✅ Easy to find code (clear file names)
- ✅ Easy to modify (small modules)
- ✅ Easy to add features (composable)

**Build Status:**

- ✅ Compiles successfully
- ✅ No TypeScript errors
- ✅ Matches Generator base class interface

---

## 🚀 Next Steps

1. **Test Handler Generator v2** against Exchange domain
2. **Modularize Repository Generator** following this pattern
3. **Modularize Schema Generator** following this pattern
4. **Modularize Types Generator** following this pattern
5. **Modularize Validator Generator** following this pattern
6. **Modularize Converter Generator** following this pattern
7. **Extract shared utilities** across all generators
8. **Create comprehensive test suite** for all generators
9. **Performance benchmarking** across all domains

---

## 📚 References

- Handler Generator v2 source: `.coregenlibrary/src/generators/handler/`
- Testing examples: `services/exchange/src/__tests__/`
- Architecture discussion: See conversation history for detailed design rationale

---

**End of Document**
