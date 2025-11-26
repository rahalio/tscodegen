/**
 * Repository Introspection Utilities
 *
 * Analyzes repository interfaces to determine available methods
 * and repository capabilities (ReadRepository vs CrudRepository).
 */

import { Project, InterfaceDeclaration } from "ts-morph";

/**
 * Repository capability types
 */
export type RepositoryType = "crud" | "read" | "custom" | "none";

/**
 * Repository method signature
 */
export interface RepositoryMethod {
  name: string;
  parameters: Array<{ name: string; type: string }>;
  returnType: string;
  isAsync: boolean;
}

/**
 * Repository analysis result
 */
export interface RepositoryAnalysis {
  type: RepositoryType;
  methods: Map<string, RepositoryMethod>;
  extends: string[];
  hasCreate: boolean;
  hasRead: boolean;
  hasUpdate: boolean;
  hasDelete: boolean;
  hasList: boolean;
}

/**
 * Repository introspection tool
 */
export class RepositoryIntrospector {
  private project: Project;

  constructor() {
    this.project = new Project({
      skipAddingFilesFromTsConfig: true,
      compilerOptions: {
        target: 99, // ESNext
        module: 99, // ESNext
      },
    });
  }

  /**
   * Analyze a repository interface file
   */
  async analyzeRepository(
    repositoryPath: string
  ): Promise<RepositoryAnalysis | null> {
    try {
      const sourceFile = this.project.addSourceFileAtPath(repositoryPath);

      // Find repository interface
      const interfaces = sourceFile.getInterfaces();
      const repoInterface = interfaces.find(
        (i) =>
          i.getName().endsWith("Repository") ||
          i.getName().includes("Repository")
      );

      if (!repoInterface) {
        return null;
      }

      return this.analyzeInterface(repoInterface);
    } catch (error) {
      return null;
    }
  }

  /**
   * Analyze repository interface declaration
   */
  private analyzeInterface(
    interfaceDecl: InterfaceDeclaration
  ): RepositoryAnalysis {
    const methods = new Map<string, RepositoryMethod>();

    // Get extended interfaces
    const extendsNames = interfaceDecl.getExtends().map((e) => e.getText());

    // Determine repository type from extends
    const type = this.determineRepositoryType(extendsNames);

    // Extract methods
    for (const method of interfaceDecl.getMethods()) {
      const name = method.getName();
      const parameters = method.getParameters().map((p) => ({
        name: p.getName(),
        type: p.getType().getText(),
      }));
      const returnType = method.getReturnType().getText();
      const isAsync = returnType.startsWith("Promise<");

      methods.set(name, {
        name,
        parameters,
        returnType,
        isAsync,
      });
    }

    // Check for standard CRUD methods
    const hasCreate =
      methods.has("create") ||
      extendsNames.some((e) => e.includes("CrudRepository"));
    const hasRead =
      methods.has("findById") ||
      methods.has("getById") ||
      extendsNames.some((e) => e.includes("ReadRepository"));
    const hasUpdate =
      methods.has("update") ||
      extendsNames.some((e) => e.includes("CrudRepository"));
    const hasDelete =
      methods.has("delete") ||
      methods.has("remove") ||
      extendsNames.some((e) => e.includes("CrudRepository"));
    const hasList =
      methods.has("list") ||
      methods.has("findAll") ||
      extendsNames.some((e) => e.includes("ReadRepository"));

    return {
      type,
      methods,
      extends: extendsNames,
      hasCreate,
      hasRead,
      hasUpdate,
      hasDelete,
      hasList,
    };
  }

  /**
   * Determine repository type from extends clause
   */
  private determineRepositoryType(extendsNames: string[]): RepositoryType {
    for (const extend of extendsNames) {
      if (extend.includes("CrudRepository")) return "crud";
      if (extend.includes("ReadRepository")) return "read";
    }

    // Check if it has custom methods only
    if (extendsNames.length > 0) return "custom";

    return "none";
  }

  /**
   * Check if repository has a specific method
   */
  hasMethod(analysis: RepositoryAnalysis, methodName: string): boolean {
    return analysis.methods.has(methodName);
  }

  /**
   * Get method signature
   */
  getMethod(
    analysis: RepositoryAnalysis,
    methodName: string
  ): RepositoryMethod | undefined {
    return analysis.methods.get(methodName);
  }

  /**
   * Suggest repository method for operation verb
   *
   * Simplified approach: Just return standard CRUD method names.
   * Don't validate existence - assume they're inherited from base interfaces.
   */
  suggestMethodForVerb(
    verb: string,
    _analysis: RepositoryAnalysis
  ): string | null {
    const verbLower = verb.toLowerCase();

    // Standard CRUD mappings - just return the standard method name
    const standardMappings: Record<string, string> = {
      create: "create",
      list: "list",
      get: "get",
      update: "update",
      delete: "delete",
    };

    // Return standard method if it's a CRUD operation
    if (standardMappings[verbLower]) {
      return standardMappings[verbLower];
    }

    // For custom operations, try to find a matching method
    // This handles actions like "refresh", "rotate", "approve"
    return verbLower;
  }

  /**
   * Validate operation against repository capabilities
   */
  validateOperation(
    verb: string,
    analysis: RepositoryAnalysis
  ): { valid: boolean; reason?: string; suggestion?: string } {
    const method = this.suggestMethodForVerb(verb, analysis);

    if (!method) {
      return {
        valid: false,
        reason: `No repository method found for operation: ${verb}`,
        suggestion: `Consider adding a ${verb} method to the repository or marking as action-only`,
      };
    }

    // Check repository type constraints
    if (verb.toLowerCase() === "create" && analysis.type === "read") {
      return {
        valid: false,
        reason: `CREATE operation on ReadRepository`,
        suggestion: `Change repository to CrudRepository or remove create operation`,
      };
    }

    if (
      (verb.toLowerCase() === "update" || verb.toLowerCase() === "delete") &&
      analysis.type === "read"
    ) {
      return {
        valid: false,
        reason: `${verb.toUpperCase()} operation on ReadRepository`,
        suggestion: `Change repository to CrudRepository or remove ${verb} operation`,
      };
    }

    return { valid: true };
  }
}
