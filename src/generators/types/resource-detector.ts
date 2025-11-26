/**
 * Resource Detector - detects CRUD resources from operations
 */

import { InterfaceDeclaration } from "ts-morph";
import { cleanPropertyName } from "./schema-extractor.js";

/**
 * CRUD resource information
 */
export interface CrudResource {
  name: string;
  ops: {
    create?: string;
    list?: string;
    get?: string;
    update?: string;
    delete?: string;
  };
}

/**
 * Infer CRUD resources from operations interface
 */
export function inferCrudResources(
  operationsIface: InterfaceDeclaration
): CrudResource[] {
  const byResource = new Map<string, CrudResource["ops"]>();

  for (const prop of operationsIface.getProperties()) {
    const opIdRaw = cleanPropertyName(prop.getName());
    const match = /^(create|update|delete|list|get)(.+)$/.exec(opIdRaw);

    if (!match || !match[1] || !match[2]) {
      // Not a CRUD operation, skip
      continue;
    }

    const verb = match[1] as keyof CrudResource["ops"];
    const suffix = match[2];

    const resourceName = deriveResourceName(verb, suffix);
    const existing = byResource.get(resourceName) ?? {};

    existing[verb] = opIdRaw;
    byResource.set(resourceName, existing);
  }

  return Array.from(byResource.entries()).map(([name, ops]) => ({
    name,
    ops,
  }));
}

/**
 * Derive resource name from verb and suffix
 */
function deriveResourceName(verb: string, rawSuffix: string): string {
  // For list and get operations with plural names, strip trailing "s" to get singular
  if ((verb === "list" || verb === "get") && rawSuffix.endsWith("s")) {
    return rawSuffix.slice(0, -1);
  }
  return rawSuffix;
}
