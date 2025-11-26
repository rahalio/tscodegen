/**
 * File system utilities for code generation
 */

import fs from "fs/promises";
import path from "path";
import { FileSystemError } from "../core/errors.js";

/**
 * Read file contents
 */
export async function readFile(filePath: string): Promise<string> {
  try {
    return await fs.readFile(filePath, "utf-8");
  } catch (error) {
    throw new FileSystemError(
      `Failed to read file: ${filePath}`,
      filePath,
      "read"
    );
  }
}

/**
 * Write file contents
 */
export async function writeFile(
  filePath: string,
  content: string
): Promise<void> {
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, content, "utf-8");
  } catch (error) {
    throw new FileSystemError(
      `Failed to write file: ${filePath}`,
      filePath,
      "write"
    );
  }
}

/**
 * Check if file exists
 */
export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if directory exists
 */
export async function directoryExists(dirPath: string): Promise<boolean> {
  try {
    const stats = await fs.stat(dirPath);
    return stats.isDirectory();
  } catch {
    return false;
  }
}

/**
 * Create directory (recursive)
 */
export async function createDirectory(dirPath: string): Promise<void> {
  try {
    await fs.mkdir(dirPath, { recursive: true });
  } catch (error) {
    throw new FileSystemError(
      `Failed to create directory: ${dirPath}`,
      dirPath,
      "create"
    );
  }
}

/**
 * Delete directory (recursive)
 */
export async function deleteDirectory(dirPath: string): Promise<void> {
  try {
    await fs.rm(dirPath, { recursive: true, force: true });
  } catch (error) {
    throw new FileSystemError(
      `Failed to delete directory: ${dirPath}`,
      dirPath,
      "delete"
    );
  }
}

/**
 * Read JSON file
 */
export async function readJsonFile<T = unknown>(filePath: string): Promise<T> {
  try {
    const content = await readFile(filePath);
    return JSON.parse(content) as T;
  } catch (error) {
    throw new FileSystemError(
      `Failed to read JSON file: ${filePath}`,
      filePath,
      "read"
    );
  }
}
