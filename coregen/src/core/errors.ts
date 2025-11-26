/**
 * Custom error types for code generation
 */

/**
 * Base error for all CoreGen errors
 */
export class CoreGenError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = "CoreGenError";
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Configuration validation error
 */
export class ConfigError extends CoreGenError {
  constructor(message: string, public readonly field?: string) {
    super(message, "CONFIG_ERROR");
    this.name = "ConfigError";
  }
}

/**
 * File system operation error
 */
export class FileSystemError extends CoreGenError {
  constructor(
    message: string,
    public readonly path: string,
    public readonly operation: "read" | "write" | "delete" | "create"
  ) {
    super(message, "FS_ERROR");
    this.name = "FileSystemError";
  }
}

/**
 * OpenAPI spec parsing error
 */
export class SpecParseError extends CoreGenError {
  constructor(
    message: string,
    public readonly specPath: string,
    public readonly parseError?: Error
  ) {
    super(message, "SPEC_PARSE_ERROR");
    this.name = "SpecParseError";
  }
}

/**
 * Code generation error
 */
export class GenerationError extends CoreGenError {
  constructor(
    message: string,
    public readonly generator: string,
    public readonly domain?: string
  ) {
    super(message, "GENERATION_ERROR");
    this.name = "GenerationError";
  }
}

/**
 * Validation error
 */
export class ValidationError extends CoreGenError {
  constructor(message: string, public readonly errors: string[]) {
    super(message, "VALIDATION_ERROR");
    this.name = "ValidationError";
  }
}

/**
 * Pipeline execution error
 */
export class PipelineError extends CoreGenError {
  constructor(
    message: string,
    public readonly stage?: string,
    public readonly failedDomains?: string[]
  ) {
    super(message, "PIPELINE_ERROR");
    this.name = "PipelineError";
  }
}

/**
 * Type guard for CoreGenError
 */
export function isCoreGenError(error: unknown): error is CoreGenError {
  return error instanceof CoreGenError;
}

/**
 * Format error for display
 */
export function formatError(error: unknown): string {
  if (error instanceof CoreGenError) {
    let message = `${error.name}: ${error.message}`;
    if (error.code) {
      message = `[${error.code}] ${message}`;
    }
    return message;
  }

  if (error instanceof Error) {
    return `Error: ${error.message}`;
  }

  return String(error);
}
