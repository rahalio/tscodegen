/**
 * Response Envelope Builder - generates response envelopes with meta
 */

import { camelCase } from "../../utils/string.js";

/**
 * Convert domain name to domain-specific transaction ID function name
 * Format: <domainPrefix>TransactionId() (e.g., blTransactionId, trTransactionId)
 * Example: "blockchain" -> "blTransactionId", "treasury" -> "trTransactionId"
 */
function getDomainTransactionIdFunctionName(domainName: string): string {
  // Map domain name to its 2-letter prefix
  const domainPrefixMap: Record<string, string> = {
    auth: "au",
    blockchain: "bl",
    "business-intelligence": "bi",
    compliance: "co",
    custodian: "cu",
    "e-documents": "ed",
    escrow: "es",
    events: "ev",
    exchange: "ex",
    "fees-billing": "fb",
    "fiat-banking": "fi",
    gateway: "gw",
    governance: "go",
    identity: "id",
    "market-oracles": "mo",
    marketplace: "mp",
    notifications: "no",
    observability: "ob",
    "pricing-refdata": "pr",
    "primary-market": "pm",
    "risk-limits": "rl",
    sandbox: "sb",
    settlements: "se",
    "tenancy-trust": "tt",
    "transfer-agent": "ta",
    treasury: "tr",
  };

  const prefix = domainPrefixMap[domainName.toLowerCase()];
  if (!prefix) {
    throw new Error(`Unknown domain: ${domainName}`);
  }

  return `${prefix}TransactionId`;
}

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
export function buildListResponse(
  domainName: string,
  hasInputParam?: boolean
): string {
  // Use validated limit if input param exists, otherwise use default
  const limitExpression = hasInputParam
    ? "(validated as any)?.limit ?? 50"
    : "50";

  const transactionIdFunction = getDomainTransactionIdFunctionName(domainName);

  return `  // 3. Repository result → response envelope
  return {
    data: {
      items: result.items,
    },
    meta: {
      correlationId: ${transactionIdFunction}(),
      timestamp: new Date().toISOString(),
      pagination: {
        nextCursor: result.nextCursor ?? null,
        prevCursor: result.prevCursor ?? null,
        limit: ${limitExpression},
      },
    },
  };`;
}

/**
 * Build response envelope for single-item operations (CREATE, GET, UPDATE, actions)
 */
export function buildSingleItemResponse(
  resource: string,
  domainName: string,
  isArrayResponse: boolean = false
): string {
  const resourceVar = camelCase(resource);
  const dataExpression = isArrayResponse ? `[${resourceVar}]` : resourceVar;
  const transactionIdFunction = getDomainTransactionIdFunctionName(domainName);

  return `  // 3. Repository result → response envelope
  return {
    data: ${dataExpression},
    meta: {
      correlationId: ${transactionIdFunction}(),
      timestamp: new Date().toISOString(),
    },
  };`;
}

/**
 * Build complete response envelope based on operation verb
 */
export function buildResponseEnvelope(
  verb: string,
  resource: string,
  domainName: string,
  hasInputParam?: boolean,
  isArrayResponse?: boolean,
  isNoContent?: boolean
): string {
  const verbLower = verb.toLowerCase();

  if (verbLower === "delete" || isNoContent) {
    return buildDeleteResponse();
  }

  if (verbLower === "list") {
    return buildListResponse(domainName, hasInputParam);
  }

  return buildSingleItemResponse(resource, domainName, isArrayResponse);
}
