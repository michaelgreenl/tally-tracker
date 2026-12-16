import { useEffect, useMemo, useState } from 'react';

import { SyncQueue } from '../infra/sync/sync-queue';
import { CounterService } from '../services/counters/counter.service';
import { getSessionScope } from '../services/session/session-scope';
import { monthRange } from '../utils/counter-history';

import type { ClientCounter, CounterChangesResponse, IncrementCounterRequest } from '@tally/core/client';
import type { DayRule, HistoryChange } from '../utils/counter-history';

type Answer = { changes: HistoryChange[]; countBefore: number | null };
type Shown = Answer & { key: string; complete: boolean };
// The last answer of the server for each counter and month. A month shows at once when the user opens it again.
const answers = new Map<string, Answer>();
const NO_CHANGES: HistoryChange[] = [];
// Months with a failed History save. The server can have that save, so the cached changes can be old. A month leaves
// this set when a load of it that started after the failure answers.
const failedSaves = new Set<string>();
// The requests that have no answer at this time. A month and the sheet of one of its days share a request.
const requests = new Map<string, Promise<CounterChangesResponse['data']>>();
// The number of failed saves of each counter.
const failures = new Map<string, number>();
export const markFailedSave = (counterId: string, year: number, month: number) => {
    failedSaves.add(`${counterId}:${year}-${month}`);
    failures.set(counterId, (failures.get(counterId) ?? 0) + 1);
    // A request of this counter from before the failure can miss the save. A new load does not share it.
    for (const request of requests.keys()) if (request.startsWith(`${counterId},`)) requests.delete(request);
};

// The taps of a counter that wait in the sync queue. The server does not have them at this time.
async function pendingChanges(counter: ClientCounter): Promise<HistoryChange[]> {
    const userId = getSessionScope().userId;
    // In a shared counter, each change has its member.
    const member = counter.type === 'SHARED' ? { userId } : {};
    return (await SyncQueue.get())
        .filter((item) => item.type === 'INCREMENT' && item.entityId === counter.id && item.queuedByUserId === userId)
        .map((item) => {
            const { amount, at, reset } = item.payload as IncrementCounterRequest;
            return {
                id: item.id,
                amount,
                at: at ? Date.parse(at) : Date.now(),
                pending: true,
                ...(reset && { reset: 'MANUAL' as const }),
                ...member,
            };
        });
}

// Follows `value` at most once in each `wait` ms.
function useThrottled<T>(value: T, wait: number) {
    const [shown, setShown] = useState(() => ({ value, at: Date.now() }));
    useEffect(() => {
        if (shown.value === value) return;
        const timer = setTimeout(() => setShown({ value, at: Date.now() }), Math.max(0, shown.at + wait - Date.now()));
        return () => clearTimeout(timer);
    }, [value, wait, shown]);
    return shown.value;
}

// The changes of a counter for one month. They load again when the server changed the counter,
// when a tap on this device changed its count, when its reset rule changed, and when `version`
// changes. The page gives a new version after it saves an edit. A refresh gives a new object
// for each counter, so the object does not start a load.
// `live` is true for the month that has the current time. A tap adds its change at the current time, so each
// count change loads only that month again. The other months follow a count change at most once in 30 s. That
// is enough for an edit of another member and for a late tap of a device that was offline.
export function useCounterHistory(
    counter: ClientCounter,
    rule: DayRule,
    year: number,
    month: number,
    version: number,
    live: boolean,
) {
    const key = `${counter.id}:${year}-${month}`;
    const [shown, setShown] = useState<Shown | null>(null);
    const current = `${counter.count},${counter.updatedAt}`;
    const earlier = useThrottled(current, 30_000);
    const state = live ? current : earlier;
    // One object for each load. The answer of an earlier load does not count.
    const load = useMemo(
        () => ({}),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [
            counter.id,
            state,
            counter.resetInterval,
            counter.resetWeekday,
            counter.resetMonthDay,
            rule.zone,
            rule.minute,
            year,
            month,
            version,
        ],
    );
    const [done, setDone] = useState<{ load: object; answered: boolean } | null>(null);

    useEffect(() => {
        let current = true;
        const { from, to } = monthRange(counter, rule, year, month);
        void (async () => {
            const failed = failures.get(counter.id);
            const request = [counter.id, from, to, version, state].join();
            const answering =
                requests.get(request) ??
                CounterService.changes(counter.id, from, to)
                    .then(
                        (response) => response.data,
                        () => undefined,
                    )
                    .finally(() => requests.delete(request));
            requests.set(request, answering);
            const received = await answering;
            // A save of this counter failed while the request ran. Its answer can miss that save.
            const answer = failures.get(counter.id) === failed ? received : undefined;
            if (answer) {
                answers.set(key, {
                    changes: answer.changes.map((change) => ({
                        ...change,
                        at: Date.parse(change.at),
                        // A shared counter sends the name of each member once, apart from the changes.
                        username: change.userId ? answer.usernames?.[change.userId] : undefined,
                    })),
                    countBefore: answer.countBefore,
                });
            }
            const pending = await pendingChanges(counter).catch(() => []);
            if (!current) return;
            if (answer) failedSaves.delete(key);
            const saved = answers.get(key);
            setShown({
                key,
                changes: [...(saved?.changes ?? []), ...pending],
                countBefore: saved?.countBefore ?? null,
                complete: Boolean(saved),
            });
            setDone({ load, answered: Boolean(answer) });
        })();
        return () => {
            current = false;
        };
        // `load` changes when the counter, the rule, or the month changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]);

    const saved = answers.get(key);
    const loaded = shown?.key === key ? shown : saved ? { ...saved, key, complete: true } : null;
    return {
        changes: loaded?.changes ?? NO_CHANGES,
        countBefore: loaded?.countBefore ?? null,
        // False when the server gave no answer for this month. Then the counts of its days are not known.
        complete: loaded?.complete ?? false,
        status: done?.load !== load ? ('loading' as const) : done.answered ? ('loaded' as const) : ('failed' as const),
        // True after a failed save of this month, until a later load answers.
        stale: failedSaves.has(key),
    };
}
