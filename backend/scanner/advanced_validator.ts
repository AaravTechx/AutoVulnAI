import { ValidationEngine, ValidationResult } from './validation_engine.ts';

export type { ValidationResult };

export async function runAdvancedValidation(targetUrl: string): Promise<ValidationResult[]> {
  try {
    const engine = new ValidationEngine(targetUrl);
    const scanData = await engine.run();
    return scanData.results;
  } catch (error) {
    console.error('Advanced validation error:', error);
    return [];
  }
}
