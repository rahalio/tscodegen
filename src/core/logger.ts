/**
 * Structured logger with levels and formatting
 */

import picocolors from "picocolors";
import type { LogLevel } from "./config.js";

const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
} as const;

export interface LoggerOptions {
  level: LogLevel;
  verbose: boolean;
  prefix?: string;
}

export class Logger {
  private level: LogLevel;
  private verbose: boolean;
  private prefix: string;

  constructor(options: LoggerOptions) {
    this.level = options.level;
    this.verbose = options.verbose;
    this.prefix = options.prefix ?? "[coregen-generic]";
  }

  /**
   * Check if a level should be logged
   */
  private shouldLog(level: LogLevel): boolean {
    return LOG_LEVELS[level] >= LOG_LEVELS[this.level];
  }

  /**
   * Format message with prefix and timestamp
   */
  private format(_level: LogLevel, message: string): string {
    const timestamp = this.verbose ? `[${new Date().toISOString()}]` : "";
    return `${timestamp} ${this.prefix} ${message}`;
  }

  /**
   * Debug logging (cyan)
   */
  debug(message: string, ...args: unknown[]): void {
    if (this.shouldLog("debug")) {
      console.log(picocolors.cyan(this.format("debug", message)), ...args);
    }
  }

  /**
   * Info logging (blue)
   */
  info(message: string, ...args: unknown[]): void {
    if (this.shouldLog("info")) {
      console.log(picocolors.blue(this.format("info", message)), ...args);
    }
  }

  /**
   * Success logging (green)
   */
  success(message: string, ...args: unknown[]): void {
    if (this.shouldLog("info")) {
      console.log(
        picocolors.green(`✅ ${this.format("info", message)}`),
        ...args
      );
    }
  }

  /**
   * Warning logging (yellow)
   */
  warn(message: string, ...args: unknown[]): void {
    if (this.shouldLog("warn")) {
      console.warn(
        picocolors.yellow(`⚠️  ${this.format("warn", message)}`),
        ...args
      );
    }
  }

  /**
   * Error logging (red)
   */
  error(message: string, error?: Error | unknown): void {
    if (this.shouldLog("error")) {
      console.error(picocolors.red(`❌ ${this.format("error", message)}`));
      if (error instanceof Error && this.verbose) {
        console.error(picocolors.gray(error.stack ?? error.message));
      } else if (error) {
        console.error(error);
      }
    }
  }

  /**
   * Step logging (bold blue)
   */
  step(message: string): void {
    if (this.shouldLog("info")) {
      console.log(picocolors.bold(picocolors.blue(`\n▶ ${message}`)));
    }
  }

  /**
   * Section header
   */
  header(message: string): void {
    if (this.shouldLog("info")) {
      const line = "═".repeat(70);
      console.log(picocolors.bold(`\n${line}`));
      console.log(picocolors.bold(picocolors.blue(`  ${message}`)));
      console.log(picocolors.bold(`${line}\n`));
    }
  }

  /**
   * Create child logger with additional prefix
   */
  child(childPrefix: string): Logger {
    return new Logger({
      level: this.level,
      verbose: this.verbose,
      prefix: `${this.prefix}:${childPrefix}`,
    });
  }
}

/**
 * Create a logger instance
 */
export function createLogger(options: Partial<LoggerOptions> = {}): Logger {
  return new Logger({
    level: options.level ?? "info",
    verbose: options.verbose ?? false,
    prefix: options.prefix,
  });
}
