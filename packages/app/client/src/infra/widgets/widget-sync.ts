import { addCounterAmount, counterValueSchema, countsInPeriod, rollCounter } from '@tally/core/client';
import { z } from 'zod';

import { CounterStorage } from '../storage/counter-storage';
import { SyncQueue } from '../sync/sync-queue';
import { assertSession } from '../../services/session/session-scope';
import { widgetBridge } from './widget-bridge';

import type { ClientCounter } from '@tally/core/client';
import type { SessionScope } from '../../services/session/session-scope';

const tapsSchema = z.array(
    z.object({
        id: z.uuid(),
        owner: z.string().min(1),
        counterId: z.string().min(1),
        amount: counterValueSchema,
        // Epoch milliseconds. Taps saved by an older widget build have no time.
        at: z.number().optional(),
    }),
);

export const pendingWidgetTaps = () => (widgetBridge ? tapsSchema.parse(JSON.parse(widgetBridge.pending())) : []);

export const WidgetSync = {
    async publish(counters: ClientCounter[], scope: SessionScope) {
        if (!widgetBridge) return;
        const { widgetReceipts } = await CounterStorage.getState();
        assertSession(scope);
        widgetBridge.publish(
            scope.userId || 'guest',
            JSON.stringify(
                counters.map(
                    ({
                        id,
                        title,
                        count,
                        increment,
                        metric,
                        goal,
                        resetInterval,
                        resetZone,
                        resetWeekday,
                        resetMonthDay,
                        resetMinute,
                        periodStart,
                    }) => ({
                        id,
                        title,
                        count,
                        increment,
                        metric,
                        goal: goal ?? null,
                        resetInterval: resetInterval ?? null,
                        resetZone: resetZone ?? null,
                        resetWeekday: resetWeekday ?? null,
                        resetMonthDay: resetMonthDay ?? null,
                        resetMinute: resetMinute ?? null,
                        // The widget reads epoch milliseconds.
                        periodStart: periodStart ? Date.parse(periodStart) : null,
                    }),
                ),
            ),
            widgetReceipts,
        );
    },

    async consume(scope: SessionScope, discardMissing = false): Promise<ClientCounter[] | null> {
        const bridge = widgetBridge;
        if (!bridge) return null;
        // The provider calls this inside writeSession, together with its counter mutation.
        // This keeps a widget import from racing an app tap that has not reached storage yet.
        assertSession(scope);
        const taps = pendingWidgetTaps().filter(
            (tap) => tap.owner === (scope.userId || 'guest') || tap.owner === 'guest',
        );
        if (!taps.length) return null;
        const state = await CounterStorage.getState();
        const pendingIds = new Set(taps.map((tap) => tap.id));
        const receipts = new Set(state.widgetReceipts.filter((id) => pendingIds.has(id)));
        const now = Date.now();
        // Apply due resets first, so a tap from an ended period cannot count in the new one.
        const counters = state.counters.map((counter) => rollCounter({ ...counter }, now));
        const accepted = taps.filter((tap) => {
            const counter = counters.find((item) => item.id === tap.counterId);
            return (
                counter &&
                (counter.userId === tap.owner ||
                    counter.shares?.some((share) => share.userId === tap.owner && share.status === 'ACCEPTED'))
            );
        });
        if (!accepted.length && !discardMissing) return null;
        for (const tap of accepted) {
            if (receipts.has(tap.id)) continue;
            const counter = counters.find((item) => item.id === tap.counterId)!;
            // The server records this tap in the history, but not in the current count.
            if (!countsInPeriod(counter, tap.at ?? now)) {
                receipts.add(tap.id);
                continue;
            }
            const count = counterValueSchema.safeParse(addCounterAmount(counter.count, tap.amount));
            // Keep the journal if another device moved the count to its limit.
            if (!count.success) throw new RangeError('Widget changes exceed the counter limit.');
            counter.count = count.data;
            receipts.add(tap.id);
        }
        assertSession(scope);
        await CounterStorage.saveState({ counters, widgetReceipts: [...receipts] });
        for (const tap of accepted) {
            assertSession(scope);
            if (tap.owner === 'guest') continue; // The existing guest consolidation sends the final count.
            await SyncQueue.add({
                id: tap.id,
                queuedByUserId: tap.owner,
                type: 'INCREMENT',
                entityId: tap.counterId,
                payload: { amount: tap.amount, ...(tap.at ? { at: new Date(tap.at).toISOString() } : {}) },
            });
        }
        assertSession(scope);
        // Keep the journal until both the local count and server command are durable.
        bridge.acknowledge((discardMissing ? taps : accepted).map((tap) => tap.id));
        // Prune receipts on the next import, not after acknowledgement. A failed cleanup
        // write must not leave the in-memory count behind the saved count.
        return counters.filter(
            (counter) =>
                counter.userId === 'guest' ||
                counter.userId === scope.userId ||
                counter.shares?.some((share) => share.userId === scope.userId && share.status === 'ACCEPTED'),
        );
    },
};
