import { z } from 'zod';

import type { ResetIntervalType } from '../types/generated/index.ts';

export const RESET_INTERVALS = ['DAILY', 'WEEKLY', 'MONTHLY'] as const satisfies readonly ResetIntervalType[];
export const resetIntervalSchema = z.enum(RESET_INTERVALS).nullable();
// Weekdays use the calendar numbers: 1 is Sunday and 7 is Saturday.
export const resetWeekdaySchema = z.number().int().min(1).max(7).nullable();
export const MONDAY = 2;

const HOUR = 3_600_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function wallClock(zone: string, at: number) {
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

function startOfDay(zone: string, year: number, month: number, day: number) {
    const midnight = Date.UTC(year, month - 1, day);
    // A zone is at most 12 hours behind UTC and 14 hours ahead. Read its offset at both ends of that range.
    const candidates = [midnight - 14 * HOUR, midnight + 12 * HOUR].map(
        (edge) => midnight - (wallTime(zone, edge) - edge),
    );
    const exact = candidates.filter((instant) => wallTime(zone, instant) === midnight);
    // Some zones skip midnight when clocks go forward. That day starts at the clock change.
    return exact.length ? Math.min(...exact) : Math.max(...candidates);
}

export const resetZoneSchema = z
    .string()
    .max(64)
    .refine((zone) => {
        try {
            wallClock(zone, 0);
            return true;
        } catch {
            return false;
        }
    }, 'Enter a valid time zone.')
    .nullable();

// The start of the day, week, or month that contains `at`. Times are epoch milliseconds.
export function periodStartAt(interval: ResetIntervalType, zone: string, at: number, weekStart = MONDAY) {
    const { year, month, day } = wallClock(zone, at);
    if (interval === 'MONTHLY') return startOfDay(zone, year, month, 1);
    if (interval === 'DAILY') return startOfDay(zone, year, month, day);
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 1;
    return startOfDay(zone, year, month, day - ((weekday - weekStart + 7) % 7));
}

export function nextResetAt(interval: ResetIntervalType, zone: string, at: number, weekStart = MONDAY) {
    const { year, month, day } = wallClock(zone, periodStartAt(interval, zone, at, weekStart));
    if (interval === 'MONTHLY') return startOfDay(zone, year, month + 1, 1);
    return startOfDay(zone, year, month, day + (interval === 'DAILY' ? 1 : 7));
}

type Resettable = {
    count: number;
    resetInterval?: ResetIntervalType | null;
    resetZone?: string | null;
    resetWeekday?: number | null;
    // ISO time. The start of the period that count belongs to.
    periodStart?: string | null;
};

// Applies a reset that is due at `now`. The app, the widget, and the server use this same rule.
export function rollCounter<T extends Resettable>(counter: T, now: number): T {
    if (!counter.resetInterval || !counter.resetZone) return counter;
    const start = periodStartAt(counter.resetInterval, counter.resetZone, now, counter.resetWeekday ?? MONDAY);
    if (counter.periodStart && Date.parse(counter.periodStart) >= start) return counter;
    return { ...counter, count: counter.periodStart ? 0 : counter.count, periodStart: new Date(start).toISOString() };
}

// A change from a period that has ended stays in the history, but not in the current count.
export function countsInPeriod(counter: Resettable, at: number) {
    return !counter.periodStart || at >= Date.parse(counter.periodStart);
}

// Sets when the counter resets. The count on screen stays; the rule decides the next reset.
export function withResetRule<T extends Resettable>(
    counter: T,
    { resetInterval, resetZone, resetWeekday }: Pick<Resettable, 'resetInterval' | 'resetZone' | 'resetWeekday'>,
    now: number,
) {
    const current = rollCounter(counter, now);
    if (!resetInterval || !resetZone) {
        return { ...current, resetInterval: null, resetZone: null, resetWeekday: null, periodStart: null };
    }
    const weekStart = resetInterval === 'WEEKLY' ? (resetWeekday ?? MONDAY) : null;
    return {
        ...current,
        resetInterval,
        resetZone,
        resetWeekday: weekStart,
        periodStart: new Date(periodStartAt(resetInterval, resetZone, now, weekStart ?? MONDAY)).toISOString(),
    };
}
