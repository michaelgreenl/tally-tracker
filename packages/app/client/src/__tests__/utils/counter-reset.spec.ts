import { describe, expect, it } from 'vitest';
import { countsInPeriod, nextResetAt, periodStartAt, rollCounter } from '@tally/core/client';

const iso = (ms: number) => new Date(ms).toISOString();
type Rule = Parameters<typeof periodStartAt>[0];

describe('counter reset periods', () => {
    it.each([
        [
            { resetInterval: 'DAILY', resetZone: 'America/Chicago' },
            '2026-11-18T23:00:00Z',
            '2026-11-18T06:00',
            '2026-11-19T06:00',
        ],
        // Clocks go forward, so this day has 23 hours.
        [
            { resetInterval: 'DAILY', resetZone: 'America/Chicago' },
            '2026-03-08T12:00:00Z',
            '2026-03-08T06:00',
            '2026-03-09T05:00',
        ],
        // Clocks skip midnight, so this day starts at 01:00.
        [
            { resetInterval: 'DAILY', resetZone: 'Africa/Cairo' },
            '2026-04-24T10:00:00Z',
            '2026-04-23T22:00',
            '2026-04-24T21:00',
        ],
        // A week starts on Monday. This time is on a Sunday.
        [
            { resetInterval: 'WEEKLY', resetZone: 'America/Chicago' },
            '2026-11-22T12:00:00Z',
            '2026-11-16T06:00',
            '2026-11-23T06:00',
        ],
        // Weekday 4 is Wednesday.
        [
            { resetInterval: 'WEEKLY', resetZone: 'America/Chicago', resetWeekday: 4 },
            '2026-11-22T12:00:00Z',
            '2026-11-18T06:00',
            '2026-11-25T06:00',
        ],
        [
            { resetInterval: 'MONTHLY', resetZone: 'Asia/Kolkata' },
            '2026-11-30T19:00:00Z',
            '2026-11-30T18:30',
            '2026-12-31T18:30',
        ],
        // The reset is at 04:30. Before that time, the period of the day before continues.
        [
            { resetInterval: 'DAILY', resetZone: 'UTC', resetMinute: 270 },
            '2026-11-18T03:00:00Z',
            '2026-11-17T04:30',
            '2026-11-18T04:30',
        ],
        // February has no day 31, so its period starts on its last day.
        [
            { resetInterval: 'MONTHLY', resetZone: 'UTC', resetMonthDay: 31, resetMinute: 600 },
            '2026-03-05T00:00:00Z',
            '2026-02-28T10:00',
            '2026-03-31T10:00',
        ],
        // Clocks skip 23:00 to 24:00 on March 28, so that reset at 23:30 moves to 00:30.
        [
            { resetInterval: 'DAILY', resetZone: 'America/Nuuk', resetMinute: 1410 },
            '2026-03-29T01:00:00Z',
            '2026-03-28T01:30',
            '2026-03-29T01:30',
        ],
    ] as const)('finds the period of %j at %s', (rule, time, start, next) => {
        const at = Date.parse(time);
        expect([iso(periodStartAt(rule, at)), iso(nextResetAt(rule, at))]).toEqual([
            `${start}:00.000Z`,
            `${next}:00.000Z`,
        ]);
    });

    it('puts every time of a year inside one period that starts where the last one ends', () => {
        const failures: string[] = [];
        const rules: Rule[] = ['America/Santiago', 'America/Havana', 'Australia/Lord_Howe', 'America/Nuuk'].flatMap(
            (resetZone) => [
                { resetInterval: 'DAILY', resetZone },
                { resetInterval: 'DAILY', resetZone, resetMinute: 1410 },
                { resetInterval: 'WEEKLY', resetZone, resetWeekday: 1, resetMinute: 150 },
                { resetInterval: 'MONTHLY', resetZone, resetMonthDay: 31, resetMinute: 30 },
            ],
        );
        for (const rule of rules) {
            for (let at = Date.UTC(2026, 0, 1); at < Date.UTC(2027, 0, 1); at += 7 * 3_600_000) {
                const start = periodStartAt(rule, at);
                const next = nextResetAt(rule, at);
                const whole = periodStartAt(rule, next) === next && periodStartAt(rule, next - 1) === start;
                if (!(start <= at && at < next && whole)) failures.push(`${JSON.stringify(rule)} ${iso(at)}`);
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

    it('leaves a counter as it is when this device does not know its time zone', () => {
        const counter = { count: 4, resetInterval: 'DAILY' as const, resetZone: 'Mars/Olympus', periodStart: iso(0) };

        expect(rollCounter(counter, Date.parse('2026-11-19T12:00:00Z'))).toBe(counter);
    });
});
