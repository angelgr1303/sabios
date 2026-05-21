import { Injectable } from '@angular/core';
import { FormArray, FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';

export interface CommandValidator {
  /** Supports dot notation for nested fields: `'address.city'`. */
  key: string;
  validators: ValidatorFn[];
}

/**
 * Recursively converts a plain command object into an Angular `FormGroup`.
 *
 * - Nested objects become nested `FormGroup`s.
 * - Arrays listed in `formArrayFields` become `FormArray`s.
 * - Validators are applied by dot-notation key.
 *
 * Usage:
 * ```ts
 * this.command = updateCartFromEntity(this.cart);
 * this.form = this.formBuilder.build(this.command, [
 *   { key: 'name', validators: [Validators.required] },
 *   { key: 'address.city', validators: [Validators.required] },
 * ]);
 * ```
 */
@Injectable({ providedIn: 'root' })
export class FormBuilderService {
  public build(
    command: Record<string, unknown>,
    validators: CommandValidator[] = [],
    formArrayFields: string[] = [],
    prefix = '',
  ): FormGroup {
    const group: Record<string, FormControl | FormGroup | FormArray> = {};

    for (const key of Object.keys(command)) {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      const value = command[key];
      const fieldValidators = validators.find((v) => v.key === fullKey)?.validators ?? [];

      if (formArrayFields.includes(fullKey) && Array.isArray(value)) {
        group[key] = new FormArray(
          value.map((item) => this.buildEntry(item, validators, formArrayFields, fullKey)),
        );
        continue;
      }

      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        group[key] = this.build(value as Record<string, unknown>, validators, formArrayFields, fullKey);
        continue;
      }

      group[key] = new FormControl(value, fieldValidators);
    }

    return new FormGroup(group);
  }

  private buildEntry(
    value: unknown,
    validators: CommandValidator[],
    formArrayFields: string[],
    prefix: string,
  ): FormControl | FormGroup {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      return this.build(value as Record<string, unknown>, validators, formArrayFields, prefix);
    }
    return new FormControl(value);
  }
}

/** Validator ensuring a number is strictly greater than zero. */
export function greaterThanZeroValidator(): ValidatorFn {
  return (control) => {
    const value = Number(control.value);
    return !Number.isNaN(value) && value > 0 ? null : { greaterThanZero: true };
  };
}

/** Re-export for convenience in consuming files. */
export { Validators };
