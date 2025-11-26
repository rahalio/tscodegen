# API Reference

## Core

### Generator

Base class for all generators.

```typescript
abstract class Generator {
  abstract readonly type: GeneratorType;
  abstract readonly name: string;
  abstract readonly version: string;

  // Main generation method
  async generate(context: GenerationContext): Promise<GenerationResult>;

  // Validate prerequisites
  async validate(context: GenerationContext): Promise<boolean>;

  // Clean output directory
  async clean(context: GenerationContext): Promise<void>;

  // Protected methods for subclasses
  protected abstract generateCode(
    context: GenerationContext
  ): Promise<GenerateResult>;
  protected async beforeGenerate(context: GenerationContext): Promise<void>;
  protected async afterGenerate(context: GenerationContext): Promise<void>;
  protected generateHeader(
    context: GenerationContext,
    additionalInfo?: string
  ): string;
}
```

### Context

Generation context shared across generators.

```typescript
interface GenerationContext {
  config: CoreGenConfig;
  domain: DomainConfig;
  logger: Logger;
  spec?: OpenAPISpec;
  metadata: GenerationMetadata;
  state: Map<string, unknown>;
}

function createContext(
  config: CoreGenConfig,
  domain: DomainConfig,
  logger: Logger,
  spec?: OpenAPISpec
): GenerationContext;
```

### Config

Configuration schemas and types.

```typescript
interface CoreGenConfig {
  domain: string | "all";
  domains?: DomainConfig[];
  paths: PathConfig;
  generators: GeneratorOptions;
  pipeline: PipelineOptions;
  logLevel: LogLevel;
  verbose: boolean;
  version?: string;
  timestamp?: string;
}

function createDefaultConfig(overrides?: Partial<CoreGenConfig>): CoreGenConfig;
```

### Logger

Structured logging with levels.

```typescript
class Logger {
  debug(message: string, ...args: unknown[]): void;
  info(message: string, ...args: unknown[]): void;
  success(message: string, ...args: unknown[]): void;
  warn(message: string, ...args: unknown[]): void;
  error(message: string, error?: Error | unknown): void;
  step(message: string): void;
  header(message: string): void;
  child(childPrefix: string): Logger;
}

function createLogger(options?: Partial<LoggerOptions>): Logger;
```

### Errors

Custom error types.

```typescript
class CoreGenError extends Error {
  constructor(message: string, code?: string);
}

class ConfigError extends CoreGenError {
  constructor(message: string, field?: string);
}

class FileSystemError extends CoreGenError {
  constructor(
    message: string,
    path: string,
    operation: "read" | "write" | "delete" | "create"
  );
}

class SpecParseError extends CoreGenError {
  constructor(message: string, specPath: string, parseError?: Error);
}

class GenerationError extends CoreGenError {
  constructor(message: string, generator: string, domain?: string);
}

function isCoreGenError(error: unknown): error is CoreGenError;
function formatError(error: unknown): string;
```

## Utilities

### String Utilities

```typescript
// Case conversion
function pascalCase(str: string): string;
function camelCase(str: string): string;
function kebabCase(str: string): string;
function snakeCase(str: string): string;
function constantCase(str: string): string;

// Pluralization
function pluralize(word: string): string;
function singularize(word: string): string;

// Capitalization
function capitalize(str: string): string;
function uncapitalize(str: string): string;

// Resource extraction
function extractResourceFromOperationId(
  operationId: string
): { resource: string; verb: string } | null;

// TypeScript generation
function generateImport(
  names: string[],
  from: string,
  options?: { type?: boolean; default?: boolean }
): string;
function cleanPropertyName(raw: string): string;
function isValidIdentifier(str: string): boolean;
function escapeStringLiteral(str: string): string;
```

### File Utilities

```typescript
// File operations
async function readFile(filePath: string): Promise<string>;
async function writeFile(filePath: string, content: string): Promise<void>;
async function deleteFile(filePath: string): Promise<void>;
async function copyFile(src: string, dest: string): Promise<void>;
async function fileExists(filePath: string): Promise<boolean>;
async function getFileStats(filePath: string): Promise<Stats>;

// Directory operations
async function createDirectory(dirPath: string): Promise<void>;
async function deleteDirectory(dirPath: string): Promise<void>;
async function directoryExists(dirPath: string): Promise<boolean>;
async function ensureDirectory(dirPath: string): Promise<void>;
async function cleanDirectory(dirPath: string): Promise<void>;
async function listFiles(dirPath: string): Promise<string[]>;
async function listDirectories(dirPath: string): Promise<string[]>;
async function findFiles(dirPath: string, pattern: RegExp): Promise<string[]>;

// JSON operations
async function readJsonFile<T = unknown>(filePath: string): Promise<T>;
async function writeJsonFile(
  filePath: string,
  data: unknown,
  options?: { pretty?: boolean }
): Promise<void>;
```

### OpenAPI Utilities

```typescript
// Spec loading
async function loadSpec(specPath: string): Promise<OpenAPISpec>;

// Operation extraction
function extractOperations(
  spec: OpenAPISpec
): Array<{ path: string; method: string; operation: Operation }>;
function getOperationById(
  spec: OpenAPISpec,
  operationId: string
): { path: string; method: string; operation: Operation } | null;

// Schema operations
function resolveRef(spec: OpenAPISpec, ref: string): Schema | null;
function getSchema(spec: OpenAPISpec, name: string): Schema | null;
function getSchemaNames(spec: OpenAPISpec): string[];
function isObjectSchema(schema: Schema): boolean;
function isEnumSchema(schema: Schema): boolean;

// Schema extraction
function extractResponseSchema(
  spec: OpenAPISpec,
  operation: Operation,
  statusCode?: string
): Schema | null;
function extractRequestSchema(
  spec: OpenAPISpec,
  operation: Operation
): Schema | null;
function extractPathParameters(
  spec: OpenAPISpec,
  operation: Operation,
  pathItem: PathItem
): string[];

// Helpers
function isOrgScoped(
  spec: OpenAPISpec,
  operation: Operation,
  pathItem: PathItem
): boolean;
function extractResourceFromPath(path: string): string | null;
```

## Generators

### HandlerGenerator

Generates business logic handlers from OpenAPI operations.

```typescript
class HandlerGenerator extends Generator {
  constructor(config?: HandlerGeneratorConfig);

  readonly type = "handler";
  readonly name = "Handler Generator";
  readonly version = "v3.0.0";
}

interface HandlerGeneratorConfig {
  includeRepositories?: boolean;
  includeValidation?: boolean;
  includeConverters?: boolean;
}
```

### RepositoryGenerator

Generates repository interfaces and base implementations.

```typescript
class RepositoryGenerator extends Generator {
  constructor(config?: RepositoryGeneratorConfig);

  readonly type = "repository";
  readonly name = "Repository Generator";
  readonly version = "v7.0.0";
}
```

### SchemaGenerator

Generates DTOs and entity types from OpenAPI schemas.

```typescript
class SchemaGenerator extends Generator {
  constructor(config?: SchemaGeneratorConfig);

  readonly type = "schema";
  readonly name = "Schema Generator";
  readonly version = "v7.0.0";
}
```

## Types

### Result Types

```typescript
interface GenerationResult {
  success: boolean;
  generator: GeneratorType;
  domain: string;
  filesGenerated: string[];
  errors: string[];
  warnings: string[];
  duration: number;
  timestamp: string;
}

interface PipelineResult {
  success: boolean;
  totalDomains: number;
  successfulDomains: number;
  failedDomains: string[];
  results: GenerationResult[];
  duration: number;
  timestamp: string;
}
```

### Config Types

```typescript
type LogLevel = "debug" | "info" | "warn" | "error";
type GeneratorType =
  | "handler"
  | "repository"
  | "schema"
  | "types"
  | "validator"
  | "converter";

interface DomainConfig {
  name: string;
  specPath: string;
  bundledPath: string;
  outputDir: string;
  enabled: boolean;
}

interface PathConfig {
  projectRoot: string;
  openApiDir: string;
  bundledDir: string;
  coreOutputDir: string;
  domainOutputDir?: string;
  adaptersOutputDir?: string;
}

interface GeneratorOptions {
  handlers: boolean;
  repositories: boolean;
  schemas: boolean;
  types: boolean;
  validators: boolean;
  converters: boolean;
}

interface PipelineOptions {
  clean: boolean;
  validate: boolean;
  skipBuild: boolean;
  parallel: boolean;
  failFast: boolean;
}
```
