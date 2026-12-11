import { z } from 'zod';

const COUNTER_SCALE = 1_000_000;
export const COUNTER_MAX = 999_999_999.999999;
export const COUNTER_TITLE_MAX_LENGTH = 50;
// A Basic account gets the History of the current month and the month before.
export const BASIC_HISTORY_MONTHS = 2;
export const counterTitleSchema = z
    .string()
    .trim()
    .min(1, 'Required')
    .max(COUNTER_TITLE_MAX_LENGTH, 'Must be 50 characters or less');

export const counterValueSchema = z
    .number()
    .min(-COUNTER_MAX)
    .max(COUNTER_MAX)
    .refine((value) => value === Math.round(value * COUNTER_SCALE) / COUNTER_SCALE, 'Use at most 6 decimal places.');
export const counterIncrementSchema = counterValueSchema.positive('Enter an increment greater than 0.');
export const counterMetricSchema = z.string().trim().max(80, 'Must be 80 characters or less').nullable();
export const counterGoalSchema = counterValueSchema.positive('Enter a goal greater than 0.').nullable();

export function addCounterAmount(count: number, amount: number) {
    // Add scaled integers so repeated decimal taps remain exact within the database range.
    return (Math.round(count * COUNTER_SCALE) + Math.round(amount * COUNTER_SCALE)) / COUNTER_SCALE;
}
