import {
    addCounterAmount,
    daysInMonth,
    hasResetRule,
    MONDAY,
    periodStartAt,
    wallClock,
    wallInstant,
} from '@tally/core/client';

import type { ClientCounter, ClientCounterChange, EditCounterChangesRequest } from '@tally/core/client';

// The member who made a change of a shared counter. The id is null after the account was deleted.
// A personal counter has no members.
type Member = { userId?: string | null; username?: string | null };
// A reset clears the count: a member did it, or the reset rule of the counter.
type Reset = Pick<ClientCounterChange, 'reset'>;
// One count change. `at` is epoch milliseconds. A pending change waits in the sync queue.
export type HistoryChange = Member & Reset & { id: string; amount: number; at: number; pending?: boolean };
// A calendar date. The month is 1 to 12.
export type HistoryDate = { year: number; month: number; day: number };
// A history day starts at the reset time of the counter, in the time zone of its reset rule.
// A counter with no reset uses midnight in the time zone of the device.
export type DayRule = { zone: string; minute: number };
type Window = { start: number; end: number };
// What the user sees as one action: the changes of one member in one minute, as one amount, or one reset.
// `ids` are the changes on the server. A new action in a draft has none.
export type HistoryAction = Member &
    Reset & { key: string; ids: string[]; amount: number; at: number; pending: boolean };
// What a date shows: the count that the counter had at the end of the day.
export type DaySummary = { count: number; reached: boolean };

const MINUTE = 60_000;
const HOUR = 3_600_000;

export const dayRuleOf = (counter: ClientCounter, deviceZone: string): DayRule =>
    hasResetRule(counter)
        ? { zone: counter.resetZone, minute: counter.resetMinute ?? 0 }
        : { zone: deviceZone, minute: 0 };

export const dayWindow = (rule: DayRule, { year, month, day }: HistoryDate): Window => ({
    start: wallInstant(rule.zone, year, month, day, rule.minute),
    end: wallInstant(rule.zone, year, month, day + 1, rule.minute),
});

// The date of the day that contains `at`.
export function dateOf(rule: DayRule, at: number): HistoryDate {
    const clock = wallClock(rule.zone, at);
    // A time before the start of the day belongs to the day of the date before.
    const early = (clock.hour % 24) * 60 + clock.minute < rule.minute;
    return addDays({ year: clock.year, month: clock.month, day: clock.day }, early ? -1 : 0);
}

// The date that is a number of days after a date. A negative number gives an earlier date.
export function addDays({ year, month, day }: HistoryDate, days: number): HistoryDate {
    const date = new Date(Date.UTC(year, month - 1, day + days));
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

// The first column of the calendar: 1 is Sunday and 7 is Saturday.
// A weekly counter starts each row on its reset day, so one row is one period.
export const firstWeekdayOf = (counter: ClientCounter) =>
    counter.resetInterval === 'WEEKLY' ? (counter.resetWeekday ?? MONDAY) : MONDAY;

// The cells of a month in rows of 7. A null cell is not a day of the month.
export function monthCells(year: number, month: number, firstWeekday: number): (number | null)[] {
    const weekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 1;
    const cells: (number | null)[] = Array.from({ length: (weekday - firstWeekday + 7) % 7 }, () => null);
    for (let day = 1; day <= daysInMonth(year, month); day += 1) cells.push(day);
    while (cells.length % 7) cells.push(null);
    return cells;
}

// The time range of the changes that a month needs. A counter that resets needs its changes
// from the start of the period that contains the first day.
export function monthRange(counter: ClientCounter, rule: DayRule, year: number, month: number) {
    const first = dayWindow(rule, { year, month, day: 1 }).start;
    const last = dayWindow(rule, { year, month, day: daysInMonth(year, month) }).end;
    return { from: hasResetRule(counter) ? periodStartAt(counter, first) : first, to: last };
}

// The actions of a day, the earliest first. An action with a sum of zero does not show.
export function dayActions(changes: readonly HistoryChange[], { start, end }: Window): HistoryAction[] {
    const groups = new Map<string, HistoryChange[]>();
    // The changes before and after a reset are two actions, also in one minute.
    let resets = 0;
    for (const change of [...changes].sort((a, b) => a.at - b.at)) {
        if (change.at < start || change.at >= end) continue;
        if (change.reset) resets += 1;
        const minute = Math.floor(change.at / MINUTE) * MINUTE;
        // In a shared counter, each member has their own action in a minute.
        const key = [change.reset ? 'reset' : minute, change.userId, resets || undefined]
            .filter((part) => part !== undefined)
            .join(':');
        groups.set(key, [...(groups.get(key) ?? []), change]);
    }
    return [...groups]
        .map(([key, group]) => ({
            key,
            ids: group.filter((change) => !change.pending).map((change) => change.id),
            amount: group.reduce((sum, change) => addCounterAmount(sum, change.amount), 0),
            at: Math.floor(group[0].at / MINUTE) * MINUTE,
            pending: group.some((change) => change.pending),
            ...(group[0].reset && { reset: group[0].reset }),
            ...(group[0].userId !== undefined && { userId: group[0].userId, username: group[0].username }),
        }))
        .filter((action) => action.reset || action.amount !== 0);
}

// The summary of each day of a month, by the day of the month. Only a day that has actions
// has a summary. `countBefore` is the count before the first change, for a counter with no reset.
export function monthSummaries(
    counter: ClientCounter,
    rule: DayRule,
    changes: readonly HistoryChange[],
    countBefore: number | null,
    year: number,
    month: number,
) {
    // The count after the changes of a time range. Each reset starts it at zero again.
    const countAt = (from: number, to: number, before = 0) => {
        const inRange = changes.filter((change) => change.at >= from && change.at < to);
        const reset = Math.max(...inRange.filter((change) => change.reset).map((change) => change.at));
        return inRange.reduce(
            (total, change) => (change.reset || change.at < reset ? total : addCounterAmount(total, change.amount)),
            reset === -Infinity ? before : 0,
        );
    };
    const countStart = counter.periodStart ? Date.parse(counter.periodStart) : -Infinity;
    const summaries = new Map<number, DaySummary>();
    for (let day = 1; day <= daysInMonth(year, month); day += 1) {
        const window = dayWindow(rule, { year, month, day });
        // A day on which only the rule did a reset has no summary.
        if (!dayActions(changes, window).some((action) => action.reset !== 'SCHEDULED')) continue;
        // A counter that resets starts each period at zero. A counter with no reset has one running
        // count. After its reset rule went away, that count starts at its period start, and an
        // earlier day shows only its own changes.
        const count = hasResetRule(counter)
            ? countAt(periodStartAt(counter, window.start), window.end)
            : window.end <= countStart
              ? countAt(window.start, window.end)
              : countAt(countStart, window.end, countBefore ?? 0);
        summaries.set(day, { count, reached: counter.goal != null && count >= counter.goal });
    }
    return summaries;
}

// The hours of a day on the clock of the device, as the instants at which they start.
export function dayHours({ start, end }: Window) {
    const first = new Date(start);
    first.setMinutes(0, 0, 0);
    const hours: number[] = [];
    for (let at = first.getTime(); at < end; at += HOUR) hours.push(at);
    return hours;
}

// The minute of the day that the clock of the device shows at an instant.
export function minuteOfDay(at: number) {
    const date = new Date(at);
    return date.getHours() * 60 + date.getMinutes();
}

// The instant in a day at which the clock of the device shows a minute of the day.
// A day that starts after midnight ends on the next date.
export function instantInDay({ start, end }: Window, minute: number) {
    for (const edge of [start, end - 1]) {
        const date = new Date(edge);
        const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minute).getTime();
        if (at >= start && at < end) return at;
    }
    // The clocks skip this time on the day that they go forward.
    return start;
}

// The request that changes the saved actions of a day into the draft.
export function historyEdits(saved: readonly HistoryAction[], draft: readonly HistoryAction[]) {
    const before = new Map(saved.map((action) => [action.key, action]));
    const after = new Map(draft.map((action) => [action.key, action]));
    const time = (at: number) => new Date(at).toISOString();
    // The server cannot change an amount. An action with a new amount goes away, and a new action replaces it.
    const gone = (action: HistoryAction) => after.get(action.key)?.amount !== action.amount;
    const edits: Required<EditCounterChangesRequest> = {
        remove: saved.filter(gone).flatMap((action) => action.ids),
        move: saved.flatMap((action) => {
            const next = after.get(action.key);
            return next && !gone(action) && next.at !== action.at ? [{ ids: action.ids, at: time(next.at) }] : [];
        }),
        add: draft
            .filter((action) => before.get(action.key)?.amount !== action.amount)
            .map((action) => ({ amount: action.amount, at: time(action.at) })),
    };
    return edits.remove.length || edits.move.length || edits.add.length ? edits : null;
}

// An amount with its sign, for example +1.
export const amountText = (amount: number) => (amount > 0 ? `+${amount}` : `−${Math.abs(amount)}`);
