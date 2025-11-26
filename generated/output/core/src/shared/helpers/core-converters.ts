/**
 * Core Converter Presets
 * Provides common type conversion utilities
 */

export class ConverterPresets {
  static toEntity<T>(data: any): T {
    return data as T;
  }

  static toDTO<T>(data: any): T {
    return data as T;
  }

  static toBulk<T>(items: any[]): T[] {
    return items as T[];
  }
}
