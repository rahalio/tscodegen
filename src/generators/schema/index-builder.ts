/**
 * Index Builder - generates resource and domain index files
 */

import path from "path";
import { writeFile } from "../../utils/file.js";
import type { OperationInfo } from "./operation-introspector.js";
import type { ResourceGroup } from "./resource-grouper.js";
import { generateDtoFilename } from "./dto-builder.js";
import { kebabCase } from "../../utils/string.js";

/**
 * Generate resource index file
 */
export async function generateResourceIndex(
  _resource: string,
  ops: OperationInfo[],
  resourcePath: string,
  entityFilename: string
): Promise<string> {
  const dtoExports = ops
    .map((op) => {
      const dtoFilename = generateDtoFilename(
        op.verb,
        op.resource,
        op.operationId
      );
      const dtoBase = dtoFilename.replace(/\.ts$/, "");
      return `export * from "./dto/${dtoBase}";`;
    })
    .join("\n");

  const entityBase = entityFilename.replace(/\.ts$/, "");
  const content = `// Auto-generated barrel export
export * from "./entity/${entityBase}";

${dtoExports}
`;

  const indexPath = path.join(resourcePath, "index.ts");
  await writeFile(indexPath, content);
  return indexPath;
}

/**
 * Generate domain-level index
 */
export async function generateDomainIndex(
  resourceGroups: ResourceGroup,
  schemaDir: string
): Promise<string> {
  const exports = Object.keys(resourceGroups)
    .sort()
    .map((resource) => {
      // Convert resource name to kebab-case to match directory structure
      const dirName = kebabCase(resource);
      return `export * from "./${dirName}";`;
    })
    .join("\n");

  const content = `// Auto-generated domain barrel export\n${exports}\n`;

  const indexPath = path.join(schemaDir, "index.ts");
  await writeFile(indexPath, content);
  return indexPath;
}
