/**
 * Import Builder - generates import statements for handlers
 */

import { pascalCase } from "../../utils/string.js";

export interface ImportOptions {
  includeRepositories: boolean;
  hasRepository: boolean;
  resource: string;
  isList: boolean;
  hasRequestBody: boolean;
  isCreate?: boolean; // Add flag for CREATE operations
  operationId: string; // Add operation ID for response type import
  responseTypeName?: string; // Explicit response type name (e.g., "CreateMarketResponse")
  domainName?: string; // Domain name for domain-specific ID prefix function
}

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
 * Build import statements for handler file
 */
export function buildImports(options: ImportOptions): string {
  const imports: string[] = [];

  // Import operation-specific response type (only if needed)
  if (options.responseTypeName) {
    imports.push(
      `import type { ${options.responseTypeName} } from "../../types.js";`
    );
  }

  if (options.includeRepositories && options.hasRepository) {
    imports.push(
      `import type { ${pascalCase(
        options.resource
      )}Repository } from "../../repositories/index.js";`
    );
  }

  if (options.isList) {
    imports.push(
      `import type { PaginationParams } from "../../../shared/repositories/_base-repository.js";`
    );
  }

  // Import domain-specific transaction ID function
  if (options.domainName) {
    const transactionIdFunction = getDomainTransactionIdFunctionName(options.domainName);
    imports.push(
      `import { ${transactionIdFunction} } from "../../../shared/helpers/id-generator.js";`
    );
  }

  // Add ulid import for CREATE operations (ID generation)
  if (options.isCreate) {
    imports.push(`import { ulid } from "ulid";`);
  }

  return imports.filter(Boolean).join("\n");
}

/**
 * Build validation function
 */
export function buildValidationFunction(
  hasRequestBody: boolean,
  hasQueryParams?: boolean
): string {
  // Need validation function if has request body OR query params
  if (!hasRequestBody && !hasQueryParams) {
    return "";
  }

  return `/**
 * Mapper: input → validated
 */
function mapInputToValidated(input: unknown): any {
  // Note: Request body validation is handled by service layer validators
  // Handlers accept validated input and focus on business logic
  return input;
}`;
}
