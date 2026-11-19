import { describe, expect, it } from 'vitest';
import { countsInPeriod, nextResetAt, periodStartAt, rollCounter } from '@tally/core/client';

import type { ResetIntervalType } from '@tally/core/client';

const iso = (ms: number) => new Date(ms).toISOString();

describe('counter reset periods', () => {
    it.each([
        ['DAILY', 'America/Chicago', '2026-11-18T23:00:00Z', '2026-11-18T06:00:00.000Z', '2026-11-19T06:00:00.000Z'],
        // Clocks go forward, so this day has 23 hours.
        ['DAILY', 'America/Chicago', '2026-03-08T12:00:00Z', '2026-03-08T06:00:00.000Z', '2026-03-09T05:00:00.000Z'],
        // Clocks skip midnight, so this day starts at 01:00.
        ['DAILY', 'Africa/Cairo', '2026-04-24T10:00:00Z', '2026-04-23T22:00:00.000Z', '2026-04-24T21:00:00.000Z'],
        // A week starts on Monday. This time is on a Sunday.
        ['WEEKLY', 'America/Chicago', '2026-11-22T12:00:00Z', '2026-11-16T06:00:00.000Z', '2026-11-23T06:00:00.000Z'],
        ['MONTHLY', 'Asia/Kolkata', '2026-11-30T19:00:00Z', '2026-11-30T18:30:00.000Z', '2026-12-31T18:30:00.000Z'],
    ] as const)('finds the %s period in %s at %s', (interval, zone, time, start, next) => {
        const at = Date.parse(time);
        expect([iso(periodStartAt(interval, zone, at)), iso(nextResetAt(interval, zone, at))]).toEqual([start, next]);
    });

    it('starts a week on the chosen day', () => {
        // This time is on a Sunday. Weekday 4 is Wednesday.
        const at = Date.parse('2026-11-22T12:00:00Z');
        expect([
            iso(periodStartAt('WEEKLY', 'America/Chicago', at, 4)),
            iso(nextResetAt('WEEKLY', 'America/Chicago', at, 4)),
        ]).toEqual(['2026-11-18T06:00:00.000Z', '2026-11-25T06:00:00.000Z']);
    });

    it('puts every time of a year inside one period that starts where the last one ends', () => {
        const failures: string[] = [];
        for (const zone of ['America/Santiago', 'America/Havana', 'Australia/Lord_Howe']) {
            for (let at = Date.UTC(2026, 0, 1); at < Date.UTC(2027, 0, 1); at += 5 * 3_600_000) {
                for (const interval of ['DAILY', 'WEEKLY', 'MONTHLY'] as ResetIntervalType[]) {
                    const start = periodStartAt(interval, zone, at);
                    const next = nextResetAt(interval, zone, at);
                    if (!(start <= at && at < next && periodStartAt(interval, zone, next) === next)) {
                        failures.push(`${zone} ${interval} ${iso(at)}`);
                    }
                }
            }
        }
        expect(failures).toEqual([]);
    });
});

describe('rollCounter', () => {
    const counter = {
        count: 3,
        resetInterval: 'DAILY' as const,
        resetZone: 'UTC',
        periodStart: '2026-11-18T00:00:00.000Z',
    };

    it('resets the count once, when a new period starts, and keeps earlier taps out of it', () => {
        expect(rollCounter(counter, Date.parse('2026-11-18T23:59:59Z'))).toBe(counter);
        const rolled = rollCounter(counter, Date.parse('2026-11-19T00:00:00Z'));
        expect(rolled).toMatchObject({ count: 0, periodStart: '2026-11-19T00:00:00.000Z' });
        expect(rollCounter({ ...rolled, count: 2 }, Date.parse('2026-11-19T12:00:00Z')).count).toBe(2);
        expect(countsInPeriod(rolled, Date.parse('2026-11-18T23:59:59Z'))).toBe(false);
    });
});
