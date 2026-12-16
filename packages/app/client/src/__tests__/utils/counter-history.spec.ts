import { describe, expect, it } from 'vitest';

import {
    dateOf,
    dayActions,
    dayRuleOf,
    dayWindow,
    historyEdits,
    instantInDay,
    monthCells,
    monthRange,
    monthSummaries,
} from '../../utils/counter-history';

import type { ClientCounter, HexColor } from '@tally/core/client';
import type { HistoryChange } from '../../utils/counter-history';

const at = (time: string) => Date.parse(time);
const iso = (time: number) => new Date(time).toISOString();
const change = (time: string, amount = 1, id = time): HistoryChange => ({ id, amount, at: at(time) });

const counter: ClientCounter = {
    id: 'water',
    userId: 'account',
    title: 'Water',
    count: 0,
    color: '#000000' as HexColor,
    metric: null,
    increment: 1,
    inviteCode: null,
    type: 'PERSONAL',
};
const utc = { zone: 'UTC', minute: 0 };

describe('history days', () => {
    it('starts a day at the reset time of the counter, in the time zone of its reset rule', () => {
        const rule = dayRuleOf(
            { ...counter, resetInterval: 'DAILY', resetZone: 'America/Chicago', resetMinute: 270 },
            'Asia/Tokyo',
        );
        const window = dayWindow(rule, { year: 2026, month: 11, day: 18 });

        expect([iso(window.start), iso(window.end)]).toEqual(['2026-11-18T10:30:00.000Z', '2026-11-19T10:30:00.000Z']);
        // 04:00 in Chicago is before the reset, so it is in the day of the date before.
        expect(dateOf(rule, at('2026-11-18T10:00:00Z'))).toEqual({ year: 2026, month: 11, day: 17 });
        expect(dateOf(rule, window.start)).toEqual({ year: 2026, month: 11, day: 18 });
    });

    it('uses midnight on the device for a counter with no reset', () => {
        const window = dayWindow(dayRuleOf(counter, 'Asia/Tokyo'), { year: 2026, month: 11, day: 18 });

        expect(iso(window.start)).toBe('2026-11-17T15:00:00.000Z');
    });

    it('starts each row of a weekly counter on its reset day', () => {
        // 1 November 2026 is a Sunday. The week starts on Wednesday, so 4 empty cells come first.
        expect(monthCells(2026, 11, 4).slice(0, 7)).toEqual([null, null, null, null, 1, 2, 3]);
        expect(monthCells(2026, 11, 4)).toHaveLength(35);
    });

    it('asks for the changes from the start of the period of a counter that resets', () => {
        const weekly: ClientCounter = { ...counter, goal: 3, resetInterval: 'WEEKLY', resetZone: 'UTC' };

        // 1 November 2026 is a Sunday. Its week started on Monday 26 October.
        expect(iso(monthRange(weekly, utc, 2026, 11).from)).toBe('2026-10-26T00:00:00.000Z');
        expect(iso(monthRange(counter, utc, 2026, 11).from)).toBe('2026-11-01T00:00:00.000Z');
    });
});

describe('history actions', () => {
    const day = dayWindow(utc, { year: 2026, month: 11, day: 18 });

    it('shows the changes of one minute as one action, and hides a sum of zero', () => {
        const actions = dayActions(
            [
                change('2026-11-18T09:41:05Z', 1, 'a'),
                change('2026-11-18T09:41:40Z', 2, 'b'),
                change('2026-11-18T12:00:00Z', 1, 'c'),
                change('2026-11-18T12:00:30Z', -1, 'd'),
                change('2026-11-19T00:00:00Z', 5, 'e'),
            ],
            day,
        );

        expect(actions).toEqual([
            {
                key: String(at('2026-11-18T09:41:00Z')),
                ids: ['a', 'b'],
                amount: 3,
                at: at('2026-11-18T09:41:00Z'),
                pending: false,
            },
        ]);
    });

    it('finds the time on a day that starts after midnight', () => {
        const late = dayWindow({ zone: 'UTC', minute: 240 }, { year: 2026, month: 11, day: 18 });
        const clockMinute = (time: string) => {
            const date = new Date(at(time));
            return date.getHours() * 60 + date.getMinutes();
        };

        // 01:00 is before the start of the day, so it is on the next date.
        expect(iso(instantInDay(late, clockMinute('2026-11-18T01:00:00Z')))).toBe('2026-11-19T01:00:00.000Z');
        expect(iso(instantInDay(late, clockMinute('2026-11-18T05:00:00Z')))).toBe('2026-11-18T05:00:00.000Z');
    });

    it('keeps the changes of two members in one minute as two actions', () => {
        const actions = dayActions(
            [
                { ...change('2026-11-18T09:41:05Z', 1, 'a'), userId: 'ana', username: 'Ana' },
                { ...change('2026-11-18T09:41:20Z', 2, 'b'), userId: 'ben', username: 'Ben' },
                { ...change('2026-11-18T09:41:40Z', 1, 'c'), userId: 'ana', username: 'Ana' },
            ],
            day,
        );

        expect(actions.map(({ userId, ids, amount }) => [userId, ids, amount])).toEqual([
            ['ana', ['a', 'c'], 2],
            ['ben', ['b'], 2],
        ]);
    });

    it('shows a reset apart from the changes of its minute, in their order', () => {
        const actions = dayActions(
            [
                change('2026-11-18T09:41:05Z', 2, 'a'),
                { ...change('2026-11-18T09:41:20Z', -2, 'b'), reset: 'MANUAL' },
                change('2026-11-18T09:41:40Z', 1, 'c'),
            ],
            day,
        );

        expect(actions.map(({ ids, reset }) => [ids, reset])).toEqual([
            [['a'], undefined],
            [['b'], 'MANUAL'],
            [['c'], undefined],
        ]);
    });

    it('sends only the differences between the saved actions and the draft', () => {
        const [kept, moved, removed, waiting] = dayActions(
            [
                change('2026-11-18T08:00:00Z', 1, 'a'),
                change('2026-11-18T09:00:00Z', 1, 'b'),
                change('2026-11-18T09:00:20Z', 1, 'c'),
                change('2026-11-18T10:00:00Z', 1, 'd'),
                { ...change('2026-11-18T11:00:00Z', 1, 'e'), pending: true },
            ],
            day,
        );
        const saved = [kept, moved, removed, waiting];
        const added = { key: 'new-1', ids: [], amount: 2, at: at('2026-11-18T15:00:00Z'), pending: false };

        expect(historyEdits(saved, [kept, { ...moved, at: at('2026-11-18T13:30:00Z') }, waiting, added])).toEqual({
            remove: ['d'],
            move: [{ ids: ['b', 'c'], at: '2026-11-18T13:30:00.000Z' }],
            add: [{ amount: 2, at: '2026-11-18T15:00:00.000Z' }],
        });
        expect(historyEdits(saved, saved)).toBeNull();
        // An action with a new amount goes away, and a new action replaces it at the time of the draft.
        expect(
            historyEdits(saved, [kept, { ...moved, amount: 5, at: at('2026-11-18T13:30:00Z') }, removed, waiting]),
        ).toEqual({
            remove: ['b', 'c'],
            move: [],
            add: [{ amount: 5, at: '2026-11-18T13:30:00.000Z' }],
        });
    });
});

describe('history day summaries', () => {
    it('counts each day of a daily goal from zero', () => {
        const daily: ClientCounter = { ...counter, goal: 2, resetInterval: 'DAILY', resetZone: 'UTC' };
        const summaries = monthSummaries(
            daily,
            utc,
            [change('2026-11-17T08:00:00Z'), change('2026-11-18T08:00:00Z'), change('2026-11-18T09:00:00Z')],
            null,
            2026,
            11,
        );

        expect([...summaries]).toEqual([
            [17, { count: 1, reached: false }],
            [18, { count: 2, reached: true }],
        ]);
    });

    it('counts a weekly goal from the start of its week, with the changes of the month before', () => {
        const weekly: ClientCounter = { ...counter, goal: 3, resetInterval: 'WEEKLY', resetZone: 'UTC' };
        const summaries = monthSummaries(
            weekly,
            utc,
            [
                change('2026-10-28T08:00:00Z'),
                change('2026-10-30T08:00:00Z'),
                change('2026-11-01T08:00:00Z'),
                change('2026-11-02T08:00:00Z'),
            ],
            null,
            2026,
            11,
        );

        // Sunday 1 November ends the week of 26 October. Monday starts a new week.
        expect([...summaries]).toEqual([
            [1, { count: 3, reached: true }],
            [2, { count: 1, reached: false }],
        ]);
    });

    it('continues the count of a counter with no reset from the count before the month', () => {
        const summaries = monthSummaries(
            { ...counter, goal: 20 },
            utc,
            [change('2026-11-05T08:00:00Z', 2), change('2026-11-20T08:00:00Z', 3)],
            17,
            2026,
            11,
        );

        expect([...summaries]).toEqual([
            [5, { count: 19, reached: false }],
            [20, { count: 22, reached: true }],
        ]);
    });

    it('starts the count of a counter at its period start after its reset rule went away', () => {
        // The counter reset each day until 19 November. Its count is the 4 of that day.
        const summaries = monthSummaries(
            { ...counter, count: 4, periodStart: '2026-11-19T00:00:00.000Z' },
            utc,
            [change('2026-11-18T08:00:00Z', 8), change('2026-11-19T08:00:00Z', 3), change('2026-11-20T08:00:00Z', 1)],
            0,
            2026,
            11,
        );

        expect([...summaries].map(([day, { count }]) => [day, count])).toEqual([
            [18, 8],
            [19, 3],
            [20, 4],
        ]);
    });

    it('starts the count of a day at zero again after a reset', () => {
        const daily: ClientCounter = { ...counter, resetInterval: 'DAILY', resetZone: 'UTC' };
        const changes: HistoryChange[] = [
            change('2026-11-18T08:00:00Z', 2),
            // The count had 38 from before the reset rule started.
            { ...change('2026-11-18T09:00:00Z', -40), reset: 'MANUAL' },
            change('2026-11-18T10:00:00Z', 3),
            { ...change('2026-11-19T00:00:00Z', -3), reset: 'SCHEDULED' },
        ];

        // On 19 November only the rule did something, so that day has no count.
        expect(
            [...monthSummaries(daily, utc, changes, null, 2026, 11)].map(([day, { count }]) => [day, count]),
        ).toEqual([[18, 3]]);
    });

    it('gives a day with actions of a counter with no goal its count at the end of the day', () => {
        const weekly: ClientCounter = { ...counter, resetInterval: 'WEEKLY', resetZone: 'UTC' };
        const changes = [change('2026-10-30T08:00:00Z', 4), change('2026-11-03T08:00:00Z', 2)];
        const days = (summaries: ReturnType<typeof monthSummaries>) =>
            [1, 2, 3, 4].map((day) => summaries.get(day)?.count);

        // Monday 2 November starts a new week at zero. A day with no action has no result.
        expect(days(monthSummaries(weekly, utc, changes, null, 2026, 11))).toEqual([
            undefined,
            undefined,
            2,
            undefined,
        ]);
        // With no reset, the count continues from the count before the changes.
        expect(days(monthSummaries(counter, utc, changes, 10, 2026, 11))).toEqual([
            undefined,
            undefined,
            16,
            undefined,
        ]);
    });
});
