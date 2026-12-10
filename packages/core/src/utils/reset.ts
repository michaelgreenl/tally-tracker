import { z } from 'zod';

import type { ResetIntervalType } from '../types/generated/index.ts';

export const RESET_INTERVALS = ['DAILY', 'WEEKLY', 'MONTHLY'] as const satisfies readonly ResetIntervalType[];
export const resetIntervalSchema = z.enum(RESET_INTERVALS).nullable();
// Weekdays use the calendar numbers: 1 is Sunday and 7 is Saturday.
export const resetWeekdaySchema = z.number().int().min(1).max(7).nullable();
export const resetMonthDaySchema = z.number().int().min(1).max(31).nullable();
export const resetMinuteSchema = z.number().int().min(0).max(1439).nullable();
export const MONDAY = 2;

// When a counter resets. The app, the widget, and the server use these same fields.
export type ResetRule = {
    resetInterval?: ResetIntervalType | null;
    // The time zone of the device that set the rule.
    resetZone?: string | null;
    // The day that starts a weekly period. Monday when it is not set.
    resetWeekday?: number | null;
    // The day of the month that starts a monthly period. The 1st when it is not set.
    // A shorter month uses its last day.
    resetMonthDay?: number | null;
    // The time of day of the reset, in minutes after midnight. Midnight when it is not set.
    resetMinute?: number | null;
};
type ActiveRule = ResetRule & { resetInterval: ResetIntervalType; resetZone: string };

const HOUR = 3_600_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

// A device can get a counter with a zone that it does not know. On that device the counter
// does not reset, and its count comes from the server.
function knowsZone(zone: string) {
    if (formatters.has(zone)) return true;
    try {
        wallClock(zone, 0);
        return true;
    } catch {
        return false;
    }
}

export const hasResetRule = <T extends ResetRule>(rule: T): rule is T & ActiveRule =>
    Boolean(rule.resetInterval && rule.resetZone && knowsZone(rule.resetZone));

// The date and time that a clock in the zone shows at an instant.
export function wallClock(zone: string, at: number) {
    let formatter = formatters.get(zone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: zone,
            hourCycle: 'h23',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
        });
        // Intl accepts any letter case, so one zone has many names. A full cache starts again.
        if (formatters.size >= 1000) formatters.clear();
        formatters.set(zone, formatter);
    }
    const parts: Record<string, number> = {};
    for (const part of formatter.formatToParts(at)) parts[part.type] = Number(part.value);
    return parts;
}

// The wall clock time in the zone, written as if it were UTC.
function wallTime(zone: string, at: number) {
    const { year, month, day, hour, minute, second } = wallClock(zone, at);
    return Date.UTC(year, month - 1, day, hour % 24, minute, second);
}

// The instant at which the wall clock in the zone shows this date and time of day.
export function wallInstant(zone: string, year: number, month: number, day: number, minute: number) {
    const wall = Date.UTC(year, month - 1, day, 0, minute);
    // A zone is at most 12 hours behind UTC and 14 hours ahead. Read its offset at both ends of that range.
    const candidates = [wall - 14 * HOUR, wall + 12 * HOUR].map((edge) => wall - (wallTime(zone, edge) - edge));
    const exact = candidates.filter((instant) => wallTime(zone, instant) === wall);
    // Clocks that go forward skip some times. A skipped time moves forward by the length of the skip.
    return exact.length ? Math.min(...exact) : Math.max(...candidates);
}

export const resetZoneSchema = z.string().max(64).refine(knowsZone, 'Enter a valid time zone.').nullable();

export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

// The start of a period. Shift 0 is the period that starts on the day, in the week, or in the month of this date.
function startOfPeriod(rule: ActiveRule, year: number, month: number, day: number, shift: number) {
    const minute = rule.resetMinute ?? 0;
    if (rule.resetInterval === 'DAILY') return wallInstant(rule.resetZone, year, month, day + shift, minute);
    if (rule.resetInterval === 'WEEKLY') {
        const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 1;
        const first = day - ((weekday - (rule.resetWeekday ?? MONDAY) + 7) % 7);
        return wallInstant(rule.resetZone, year, month, first + 7 * shift, minute);
    }
    const target = month + shift;
    const monthDay = Math.min(rule.resetMonthDay ?? 1, daysInMonth(year, target));
    return wallInstant(rule.resetZone, year, target, monthDay, minute);
}

// The period that contains `at`: its start, and the start of the next period. Times are epoch milliseconds.
function periodAt(rule: ActiveRule, at: number) {
    const { year, month, day } = wallClock(rule.resetZone, at);
    let shift = 0;
    // The period of this date starts after `at` when the reset time of the date is still to come.
    while (startOfPeriod(rule, year, month, day, shift) > at) shift -= 1;
    return {
        start: startOfPeriod(rule, year, month, day, shift),
        next: startOfPeriod(rule, year, month, day, shift + 1),
    };
}

export const periodStartAt = (rule: ActiveRule, at: number) => periodAt(rule, at).start;
export const nextResetAt = (rule: ActiveRule, at: number) => periodAt(rule, at).next;

type Resettable = ResetRule & {
    count: number;
    // ISO time. The start of the period that count belongs to.
    periodStart?: string | null;
};

// Applies a reset that is due at `now`. The app, the widget, and the server use this same rule.
export function rollCounter<T extends Resettable>(counter: T, now: number): T {
    if (!hasResetRule(counter)) return counter;
    const start = periodStartAt(counter, now);
    if (counter.periodStart && Date.parse(counter.periodStart) >= start) return counter;
    return { ...counter, count: counter.periodStart ? 0 : counter.count, periodStart: new Date(start).toISOString() };
}

// A change from a period that has ended stays in the history, but not in the current count.
// A counter with no reset can have a period start too: the start of its count, from when its rule went away.
export function countsInPeriod(counter: Resettable, at: number) {
    return !counter.periodStart || at >= Date.parse(counter.periodStart);
}

// Sets when the counter resets. The count on screen stays; the rule decides the next reset.
export function withResetRule<T extends Resettable>(counter: T, rule: ResetRule, now: number) {
    const current = rollCounter(counter, now);
    if (!hasResetRule(rule)) {
        return {
            ...current,
            resetInterval: null,
            resetZone: null,
            resetWeekday: null,
            resetMonthDay: null,
            resetMinute: null,
            // The count is the count of the last period. Its start stays, so the history knows
            // which changes the count has.
            periodStart: current.periodStart ?? null,
        };
    }
    // Only the fields that the interval uses are kept.
    const next = {
        resetInterval: rule.resetInterval,
        resetZone: rule.resetZone,
        resetWeekday: rule.resetInterval === 'WEEKLY' ? (rule.resetWeekday ?? MONDAY) : null,
        resetMonthDay: rule.resetInterval === 'MONTHLY' ? (rule.resetMonthDay ?? 1) : null,
        resetMinute: rule.resetMinute ?? 0,
    };
    // A new rule can start its period before the start that the count has, for example Daily to Weekly
    // on a Wednesday. The count has only the changes from its own start, so the later start stays.
    const start = Math.max(periodStartAt(next, now), current.periodStart ? Date.parse(current.periodStart) : 0);
    return { ...current, ...next, periodStart: new Date(start).toISOString() };
}
