/**
 * Base Repository Interface
 * Provides common CRUD operations for all repositories
 */

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface ReadRepository<T, ID, P = PaginationParams> {
  /** Get all items */
  getAll(params?: P): Promise<T[]>;

  /** Get item by ID */
  getById(id: ID): Promise<T | null>;

  /** Check if item exists */
  exists(id: ID): Promise<boolean>;
}
