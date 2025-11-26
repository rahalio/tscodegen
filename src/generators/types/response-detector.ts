/**
 * Response Detector - detects response codes and content types
 */

import { InterfaceDeclaration } from "ts-morph";

/**
 * Response code detection result
 */
export interface ResponseCodeInfo {
  code: string;
  hasJson: boolean;
}

/**
 * Detect response code and JSON content for an operation
 */
export function detectResponseCode(
  operationsIface: InterfaceDeclaration,
  operationId: string,
  defaultCode: string
): ResponseCodeInfo {
  try {
    const opProp = operationsIface.getProperty(operationId);
    if (!opProp) return { code: defaultCode, hasJson: false };

    const typeNode = opProp.getTypeNode();
    if (!typeNode) return { code: defaultCode, hasJson: false };

    const typeText = typeNode.getText();

    // Check if response has application/json content
    const hasJson =
      typeText.includes('"application/json"') ||
      typeText.includes("'application/json'");

    // Success codes in order of preference
    const successCodes = ["200", "201", "202", "204"];

    // Look for response codes in the type text
    for (const code of successCodes) {
      const patterns = [
        new RegExp(`["']${code}["']`, "g"),
        new RegExp(`\\b${code}:`, "g"),
      ];

      for (const pattern of patterns) {
        if (pattern.test(typeText)) {
          return { code, hasJson };
        }
      }
    }

    // Fallback: try to extract first 2xx code from responses
    const responsesMatch = typeText.match(
      /responses[:\s]*\{[^}]*["']?(\d{3})["']?/
    );
    if (responsesMatch && responsesMatch[1]) {
      const code = responsesMatch[1];
      if (successCodes.includes(code)) {
        return { code, hasJson };
      }
    }
  } catch {
    // Silently ignore errors and return default
  }

  return { code: defaultCode, hasJson: false };
}
