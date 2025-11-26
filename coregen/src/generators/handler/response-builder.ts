/**
 * Response Envelope Builder - generates response envelopes with meta
 */

import { camelCase } from "../../utils/string.js";

/**
 * Build response envelope for DELETE operations
 */
export function buildDeleteResponse(): string {
  return `  // 3. Success response (no content body)
  return;`;
}

/**
 * Build response envelope for LIST operations
 */
export function buildListResponse(domainPrefix: string): string {
  return `  // 3. Repository result → response envelope
  const response = {
    data: {
      items: result.items,
    },
    meta: {
      correlationId: generateIdPrefix("${domainPrefix}"),
      timestamp: new Date().toISOString(),
      pagination: {
        nextCursor: result.nextCursor ?? null,
        prevCursor: result.prevCursor ?? null,
        limit: (validated as any)?.limit ?? 50,
      },
    },
  } satisfies ResponseType;
  return response;`;
}

/**
 * Build response envelope for single-item operations (CREATE, GET, UPDATE, actions)
 */
export function buildSingleItemResponse(
  resource: string,
  domainPrefix: string
): string {
  const resourceVar = camelCase(resource);

  return `  // 3. Repository result → response envelope
  const response = {
    data: ${resourceVar},
    meta: {
      correlationId: generateIdPrefix("${domainPrefix}"),
      timestamp: new Date().toISOString(),
    },
  } satisfies ResponseType;
  return response;`;
}

/**
 * Build complete response envelope based on operation verb
 */
export function buildResponseEnvelope(
  verb: string,
  resource: string,
  domainPrefix: string
): string {
  const verbLower = verb.toLowerCase();

  if (verbLower === "delete") {
    return buildDeleteResponse();
  }

  if (verbLower === "list") {
    return buildListResponse(domainPrefix);
  }

  return buildSingleItemResponse(resource, domainPrefix);
}
