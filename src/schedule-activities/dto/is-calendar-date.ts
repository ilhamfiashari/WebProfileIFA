import { ValidateBy, type ValidationOptions } from 'class-validator';
import { isCalendarDate } from '../session-time';

/** A real YYYY-MM-DD calendar date. A bare `@Matches(/^\d{4}-\d{2}-\d{2}$/)`
 * accepts "2026-13-45", which then becomes an Invalid Date deep inside a
 * service and surfaces as a 500 instead of a 400. */
export function IsCalendarDate(options?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isCalendarDate',
      validator: {
        validate: (value) => isCalendarDate(value),
        defaultMessage: () => 'Tanggal tidak valid.',
      },
    },
    options,
  );
}
