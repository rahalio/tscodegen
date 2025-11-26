/**
 * Generation context - shared state across generators
 */

import type { CoreGenConfig, DomainConfig } from "./config.js";
import type { Logger } from "./logger.js";

export interface GenerationContext {
  /** Configuration */
  config: CoreGenConfig;

  /** Current domain being processed */
  domain: DomainConfig;

  /** Logger instance */
  logger: Logger;

  /** OpenAPI specification (parsed) */
  spec?: OpenAPISpec;

  /** Generation metadata */
  metadata: GenerationMetadata;

  /** Shared state between generators */
  state: Map<string, unknown>;
}

/**
 * OpenAPI specification type (simplified)
 */
export interface OpenAPISpec {
  openapi: string;
  info: {
    title: string;
    version: string;
    description?: string;
  };
  paths: Record<string, PathItem>;
  components?: {
    schemas?: Record<string, Schema>;
    responses?: Record<string, Response>;
    parameters?: Record<string, Parameter>;
    requestBodies?: Record<string, RequestBody>;
  };
}

export interface PathItem {
  get?: Operation;
  post?: Operation;
  put?: Operation;
  patch?: Operation;
  delete?: Operation;
  parameters?: Parameter[];
}

export interface Operation {
  operationId?: string;
  summary?: string;
  description?: string;
  tags?: string[];
  parameters?: Parameter[];
  requestBody?: RequestBody;
  responses?: Record<string, Response>;
}

export interface Schema {
  type?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: unknown[];
  allOf?: Schema[];
  oneOf?: Schema[];
  anyOf?: Schema[];
  $ref?: string;
  description?: string;
}

export interface Response {
  description: string;
  content?: Record<string, MediaType>;
  $ref?: string;
}

export interface RequestBody {
  required?: boolean;
  content?: Record<string, MediaType>;
  $ref?: string;
}

export interface MediaType {
  schema?: Schema;
}

export interface Parameter {
  name: string;
  in: "path" | "query" | "header" | "cookie";
  required?: boolean;
  schema?: Schema;
  $ref?: string;
}

/**
 * Generation metadata
 */
export interface GenerationMetadata {
  /** Generation timestamp */
  timestamp: string;

  /** Generator version */
  version: string;

  /** Source spec path */
  sourcePath: string;

  /** Output path */
  outputPath: string;
}

/**
 * Create a generation context
 */
export function createContext(
  config: CoreGenConfig,
  domain: DomainConfig,
  logger: Logger,
  spec?: OpenAPISpec
): GenerationContext {
  // Resolve domain paths
  const specPath = domain.specPath || "";
  const bundledPath = domain.bundledPath || "";
  const outputDir = domain.outputDir || "";

  return {
    config,
    domain,
    logger,
    spec,
    metadata: {
      timestamp: new Date().toISOString(),
      version: config.version ?? "1.0.0",
      sourcePath: bundledPath || specPath,
      outputPath: outputDir,
    },
    state: new Map(),
  };
}

/**
 * Get state value from context
 */
export function getState<T>(
  context: GenerationContext,
  key: string
): T | undefined {
  return context.state.get(key) as T | undefined;
}

/**
 * Set state value in context
 */
export function setState<T>(
  context: GenerationContext,
  key: string,
  value: T
): void {
  context.state.set(key, value);
}
