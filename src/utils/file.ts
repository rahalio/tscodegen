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
 * Delete file
 */
export async function deleteFile(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch (error) {
    throw new FileSystemError(
      `Failed to delete file: ${filePath}`,
      filePath,
      "delete"
    );
  }
}

/**
 * List files in directory
 */
export async function listFiles(dirPath: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(dirPath, entry.name));
  } catch (error) {
    throw new FileSystemError(
      `Failed to list files in directory: ${dirPath}`,
      dirPath,
      "read"
    );
  }
}

/**
 * List directories in directory
 */
export async function listDirectories(dirPath: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(dirPath, entry.name));
  } catch (error) {
    throw new FileSystemError(
      `Failed to list directories in: ${dirPath}`,
      dirPath,
      "read"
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

/**
 * Write JSON file
 */
export async function writeJsonFile(
  filePath: string,
  data: unknown,
  options?: { pretty?: boolean }
): Promise<void> {
  const content = options?.pretty
    ? JSON.stringify(data, null, 2)
    : JSON.stringify(data);

  await writeFile(filePath, content);
}

/**
 * Copy file
 */
export async function copyFile(src: string, dest: string): Promise<void> {
  try {
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(src, dest);
  } catch (error) {
    throw new FileSystemError(
      `Failed to copy file from ${src} to ${dest}`,
      src,
      "read"
    );
  }
}

/**
 * Get file stats
 */
export async function getFileStats(filePath: string) {
  try {
    return await fs.stat(filePath);
  } catch (error) {
    throw new FileSystemError(
      `Failed to get stats for file: ${filePath}`,
      filePath,
      "read"
    );
  }
}

/**
 * Ensure directory exists (create if not)
 */
export async function ensureDirectory(dirPath: string): Promise<void> {
  if (!(await directoryExists(dirPath))) {
    await createDirectory(dirPath);
  }
}

/**
 * Clean directory (delete and recreate)
 */
export async function cleanDirectory(dirPath: string): Promise<void> {
  if (await directoryExists(dirPath)) {
    await deleteDirectory(dirPath);
  }
  await createDirectory(dirPath);
}

/**
 * Read directory entries
 */
export async function readDirectory(dirPath: string): Promise<string[]> {
  try {
    return await fs.readdir(dirPath);
  } catch (error) {
    throw new FileSystemError(
      `Failed to read directory: ${dirPath}`,
      dirPath,
      "read"
    );
  }
}

/**
 * Find files matching pattern (glob-like)
 */
export async function findFiles(
  dirPath: string,
  pattern: RegExp
): Promise<string[]> {
  const results: string[] = [];

  async function walk(dir: string): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile() && pattern.test(fullPath)) {
        results.push(fullPath);
      }
    }
  }

  await walk(dirPath);
  return results;
}
