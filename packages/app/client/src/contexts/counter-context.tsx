import * as Crypto from 'expo-crypto';
import {
    addCounterAmount,
    counterTitleSchema,
    counterValueSchema,
    counterIncrementSchema,
    counterMetricSchema,
    counterGoalSchema,
    hasResetRule,
    nextResetAt,
    REQUEST_FAILED_MESSAGE,
    resetIntervalSchema,
    resetMinuteSchema,
    resetMonthDaySchema,
    resetWeekdaySchema,
    resetZoneSchema,
    rollCounter,
    withResetRule,
} from '@tally/core/client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { ApiError, getErrorMessage, MessageError } from '../infra/http/api';
import { CounterService } from '../services/counters/counter.service';
import { SyncManager } from '../infra/sync/sync-manager';
import { SyncQueue } from '../infra/sync/sync-queue';
import { WidgetSync } from '../infra/widgets/widget-sync';
import { ReminderScheduler } from '../infra/notifications/reminder-scheduler';
import { COUNTERS_KEY } from '../infra/storage/counter-storage';
import { ReminderStorage } from '../infra/storage/reminder-storage';
import {
    REMINDER_LIMIT,
    REMINDER_LIMIT_MESSAGE,
    REMINDER_PERMISSION_MESSAGE,
    reminderRequests,
} from '../utils/reminders';
import { assertSession, getSessionScope, SessionChangedError, writeSession } from '../services/session/session-scope';
import {
    connectSocket,
    disconnectSocket,
    subscribeToCounterUpdates,
    subscribeToPresence,
    updatePresence,
} from '../infra/socket/socket';
import { useSession } from './session-context';

import {
    GUEST_COUNTER_LIMIT_MESSAGE,
    isGuestEligible,
    isGuestCounterLimitReached,
    orderCounters,
    reconcileAuthenticatedCounters,
} from '../utils/counter-rules';

import type { ClientCounter, EditCounterChangesRequest, HexColor, UpdateCounterRequest } from '@tally/core/client';
import type { PropsWithChildren } from 'react';
import type { SyncStatus } from '../infra/sync/sync-manager';
import type { Reminder } from '../utils/reminders';

type ActionResult = { success: true } | { success: false; message: string };
// The parts of a reset rule that a screen sets. The time zone comes from the device.
type ResetSettings = Pick<UpdateCounterRequest, 'resetInterval' | 'resetWeekday' | 'resetMonthDay' | 'resetMinute'>;
type CounterSettings = Pick<UpdateCounterRequest, 'goal'> & ResetSettings;
const validResetSettings = (rule: ResetSettings) =>
    resetIntervalSchema.optional().safeParse(rule.resetInterval).success &&
    resetWeekdaySchema.optional().safeParse(rule.resetWeekday).success &&
    resetMonthDaySchema.optional().safeParse(rule.resetMonthDay).success &&
    resetMinuteSchema.optional().safeParse(rule.resetMinute).success;

// A reset uses the time zone of the device that sets it.
export function deviceTimeZone() {
    const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && resetZoneSchema.safeParse(zone).success ? zone : 'UTC';
}

const rollCounters = (counters: ClientCounter[]) => {
    const now = Date.now();
    return counters.map((counter) => rollCounter(counter, now));
};

type CounterContextValue = {
    counters: ClientCounter[];
    onlineUserIds: ReadonlySet<string>;
    loading: boolean;
    refreshing: boolean;
    syncError: boolean;
    eligibleCount: number;
    refreshCounters: () => void;
    createCounter: (
        title: string,
        color: HexColor,
        metric?: string,
        settings?: CounterSettings,
        reminder?: Reminder | null,
    ) => Promise<ActionResult>;
    shareCounter: (
        counterId: string,
    ) => Promise<{ success: true; inviteCode: string } | { success: false; message: string }>;
    incrementCounter: (counterId: string, amount: number, reset?: true) => Promise<ActionResult>;
    updateCounter: (counterId: string, updates: UpdateCounterRequest) => Promise<ActionResult>;
    deleteCounter: (counter: ClientCounter) => Promise<ActionResult>;
    joinCounter: (inviteCode: string) => Promise<ActionResult>;
    reorderCounters: (ids: string[]) => Promise<ActionResult>;
    editHistory: (counterId: string, edits: EditCounterChangesRequest) => Promise<ActionResult>;
    remindersSupported: boolean;
    reminders: Readonly<Record<string, Reminder>>;
    setReminder: (counterId: string, reminder: Reminder | null) => Promise<ActionResult>;
};

const CounterContext = createContext<CounterContextValue | null>(null);
const ok = (): ActionResult => ({ success: true });
const fail = (message: string): ActionResult => ({ success: false, message });

export function CounterProvider({ children }: PropsWithChildren) {
    const { sessionId, user } = useSession();
    // On the web, a sign-in in another tab restores the account in this session. The account then starts again,
    // so it does not show the guest counters before its load moves them.
    return <AccountCounters key={`${sessionId}:${user?.id ?? ''}`}>{children}</AccountCounters>;
}

function AccountCounters({ children }: PropsWithChildren) {
    const session = useSession();
    const [scope] = useState(getSessionScope);
    const [counters, setCounters] = useState<ClientCounter[]>([]);
    const [onlineUserIds, setOnlineUserIds] = useState<ReadonlySet<string>>(new Set());
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [syncError, setSyncError] = useState(false);
    const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
    const [refreshKey, setRefreshKey] = useState(0);
    const countersRef = useRef<ClientCounter[]>([]);
    const [reminders, setReminders] = useState<Readonly<Record<string, Reminder>>>({});
    // Each account and the guest have their own reminders. They load when the session is ready. Before that, the
    // user is null, also with a saved sign-in. Scheduling waits for them, so a launch does not cancel them.
    const savedReminders = useRef<Promise<Record<string, Reminder>> | null>(null);
    if (session.ready) savedReminders.current ??= ReminderStorage.getAll(session.user?.id || 'guest').catch(() => ({}));
    const revision = useRef(0);
    const pendingWrites = useRef(0);
    // After sign-in, the stored guest counters move to the account when a load of this session saves.
    // Until then, the screen does not show them, and a write keeps them in storage.
    const loaded = useRef(false);
    const refreshTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const refreshWaits = useRef(false);
    // A write, its answer, and its socket echo each ask for a refresh. The first request fetches at once.
    // The requests of the next 300 ms share one more fetch at the end of that time. The revision changes
    // at once, so an older fetch is not used.
    const requestRefresh = useCallback(() => {
        revision.current += 1;
        if (refreshTimer.current) {
            refreshWaits.current = true;
            return;
        }
        setRefreshKey((key) => key + 1);
        const endWindow = () => {
            refreshTimer.current = undefined;
            if (!refreshWaits.current) return;
            refreshWaits.current = false;
            setRefreshKey((key) => key + 1);
            refreshTimer.current = setTimeout(endWindow, 300);
        };
        refreshTimer.current = setTimeout(endWindow, 300);
    }, []);
    useEffect(() => () => clearTimeout(refreshTimer.current), []);

    // A refresh that the user asks for fetches at once.
    function refreshCounters() {
        if (loading || refreshing) return;
        setRefreshing(true);
        revision.current += 1;
        setRefreshKey((key) => key + 1);
    }

    const importWidgetChanges = useCallback(
        async (discardMissing = false) => {
            let next: ClientCounter[] | null;
            try {
                next = await WidgetSync.consume(scope, discardMissing);
            } catch (error) {
                if (!(error instanceof RangeError)) throw error;
                // Keep the failed state visible, but allow a decrement or deletion to resolve it.
                setSyncError(true);
                return;
            }
            assertSession(scope);
            if (next) {
                revision.current += 1;
                countersRef.current = next;
                setCounters(next);
            }
        },
        [scope],
    );

    const applyReminders = useCallback(async (counters: ClientCounter[]) => {
        // A deleted or renamed counter, or another account, changes the scheduled reminders.
        const saved = await savedReminders.current!;
        await ReminderScheduler.apply(reminderRequests(counters, saved));
    }, []);

    const replaceCounters = useCallback(
        async (counters: ClientCounter[], hidden: readonly ClientCounter[] = []) => {
            assertSession(scope);
            // Apply due resets before the counts show, save, or reach the widget.
            const next = rollCounters(counters);
            countersRef.current = next;
            setCounters(next);
            await CounterService.persist([...next, ...hidden]);
            await WidgetSync.publish(next, scope);
            void applyReminders(next).catch(() => console.warn('Reminder scheduling failed'));
        },
        [applyReminders, scope],
    );

    useEffect(() => {
        if (session.ready) void savedReminders.current!.then(setReminders);
    }, [session.ready]);

    const persistMutation = useCallback(
        async (update: (current: ClientCounter[]) => ClientCounter[], enqueue?: () => Promise<void>) => {
            revision.current += 1;
            pendingWrites.current += 1;
            try {
                await writeSession(scope, async () => {
                    await importWidgetChanges();
                    const next = update(rollCounters(countersRef.current));
                    const waiting = loaded.current
                        ? []
                        : (await CounterService.getAllLocal()).filter(
                              (counter) => counter.userId === 'guest' && !next.some((item) => item.id === counter.id),
                          );
                    await Promise.all([replaceCounters(next, waiting), enqueue?.()]);
                });
            } finally {
                pendingWrites.current -= 1;
                if (scope.userId && scope === getSessionScope()) requestRefresh();
            }
        },
        [importWidgetChanges, replaceCounters, requestRefresh, scope],
    );

    // A guest on the web keeps counters in this browser only. When another tab changes them, this tab
    // loads them again, so its next write does not remove the other tab's counters.
    useEffect(() => {
        if (Platform.OS !== 'web' || scope.userId) return;
        const reload = (event: StorageEvent) => {
            if (event.key === null || event.key === COUNTERS_KEY) requestRefresh();
        };
        window.addEventListener('storage', reload);
        return () => window.removeEventListener('storage', reload);
    }, [requestRefresh, scope.userId]);

    useEffect(() => {
        SyncManager.init(setSyncStatus, requestRefresh);
        // Events invalidate a snapshot. Their payload can precede pending local writes.
        const unsubscribe = subscribeToCounterUpdates(requestRefresh, requestRefresh);
        const appState = AppState.addEventListener('change', (state) => {
            updatePresence(state);
            if (state === 'active') requestRefresh();
        });

        return () => {
            unsubscribe();
            appState.remove();
            disconnectSocket();
            SyncManager.dispose();
        };
    }, [requestRefresh]);

    useEffect(() => {
        const now = Date.now();
        const next = Math.min(
            ...counters.map((counter) => (hasResetRule(counter) ? nextResetAt(counter, now) : Infinity)),
        );
        if (next === Infinity) return;
        // Timers stop in the background. The app refreshes again when it becomes active.
        const timer = setTimeout(requestRefresh, Math.min(next - now + 250, 3_600_000));
        return () => clearTimeout(timer);
    }, [counters, requestRefresh]);

    useEffect(() => {
        if (!session.user?.id) return;
        let version = 0;
        const clear = () => {
            version += 1;
            setOnlineUserIds(new Set());
        };
        const refresh = () => {
            const request = ++version;
            void CounterService.presence(scope)
                .then((response) => {
                    if (request === version && scope === getSessionScope()) {
                        setOnlineUserIds(new Set(response.data ?? []));
                    }
                })
                .catch(() => {
                    if (request === version) setOnlineUserIds(new Set());
                });
        };
        const unsubscribe = subscribeToPresence(refresh, clear);
        return () => {
            version += 1;
            unsubscribe();
        };
    }, [scope, session.user?.id]);

    useEffect(() => {
        if (!session.ready) return;

        const userId = session.user?.id || null;
        let active = true;

        void (async () => {
            setSyncError(false);

            try {
                await writeSession(scope, () => importWidgetChanges());
                if (!active) return;
                const fetchRevision = revision.current;
                const order = await CounterService.getOrder(userId || 'guest');
                if (!userId) {
                    disconnectSocket();
                    await writeSession(scope, async () => {
                        if (!active || fetchRevision !== revision.current || pendingWrites.current > 0) return;
                        const localCounters = (await CounterService.getAllLocal()).filter(
                            (counter) => counter.userId === 'guest',
                        );
                        loaded.current = true;
                        await replaceCounters(orderCounters(localCounters, order));
                        await importWidgetChanges(true);
                    });
                    return;
                }

                // A reset that is due shows at once. The answer of the server can take seconds.
                const due = rollCounters(countersRef.current);
                if (due.some((counter, index) => counter !== countersRef.current[index])) {
                    countersRef.current = due;
                    setCounters(due);
                }
                const beforeFetch = countersRef.current;
                const localCounters = await CounterService.getAllLocal();

                let remoteCounters: ClientCounter[] | null = null;
                try {
                    remoteCounters = await CounterService.fetchRemote(scope);
                } catch {
                    // Keep the local snapshot available while offline.
                }

                const pending = await SyncQueue.get();
                const reconciled = reconcileAuthenticatedCounters(
                    countersRef.current === beforeFetch ? localCounters : countersRef.current,
                    remoteCounters,
                    userId,
                    pending,
                );

                if (!active || fetchRevision !== revision.current || pendingWrites.current > 0) return;
                assertSession(scope);
                // Without this, a refused change of such a counter keeps "Sync failed" on for good.
                for (const id of reconciled.strandedIds) await SyncQueue.removeCounter(userId, id);
                setSyncError(reconciled.syncError);
                // Refresh count/content without moving cards whenever server updatedAt ordering changes.
                const currentOrder = countersRef.current.map((counter) => counter.id);
                const next = orderCounters(reconciled.counters, currentOrder.length ? currentOrder : order);
                const saved = await writeSession(scope, async () => {
                    if (!active || fetchRevision !== revision.current || pendingWrites.current > 0) return false;
                    if (reconciled.guestCounters.length) {
                        // The guest counters keep their IDs. Their reminders go to the account before it schedules them.
                        const earlier = savedReminders.current!;
                        savedReminders.current = earlier
                            .then(() => ReminderStorage.moveGuestTo(userId))
                            .catch(() => earlier);
                        void savedReminders.current.then(setReminders);
                        // A later launch moves only counters without a command. So the reminders save first.
                        await savedReminders.current;
                        // Guest counters move to the account. Their CREATE commands save before the counters do.
                        // After a stop between the two writes, the next launch finds the commands.
                        await CounterService.consolidate(reconciled.guestCounters, scope);
                    }
                    loaded.current = true;
                    await replaceCounters(next);
                    return true;
                });
                // A counter cache can be empty after an account switch. Import its saved widget taps after
                // this run saves the fetched counters. Only a saved fetch can retire missing IDs.
                await writeSession(scope, () => importWidgetChanges(saved && remoteCounters !== null));
                assertSession(scope);
                connectSocket();
                await SyncManager.processQueue();
            } catch (error: unknown) {
                if (error instanceof SessionChangedError) return;
                if (active) setSyncError(true);
                console.warn('Counter initialization failed');
            } finally {
                if (active) {
                    setLoading(false);
                    setRefreshing(false);
                }
            }
        })();

        return () => {
            active = false;
        };
    }, [importWidgetChanges, replaceCounters, session.ready, session.user?.id, refreshKey, scope]);

    async function createCounter(
        title: string,
        color: HexColor,
        metric = '',
        { goal = null, ...rule }: CounterSettings = {},
        reminder: Reminder | null = null,
    ): Promise<ActionResult> {
        const parsedTitle = counterTitleSchema.safeParse(title);
        if (!parsedTitle.success) return fail(parsedTitle.error.issues[0].message);
        if (!counterMetricSchema.safeParse(metric).success) return fail('Must be 80 characters or less');
        if (!counterGoalSchema.safeParse(goal).success) return fail(REQUEST_FAILED_MESSAGE);
        if (!validResetSettings(rule)) return fail(REQUEST_FAILED_MESSAGE);
        const draft: ClientCounter = {
            id: Crypto.randomUUID(),
            title: parsedTitle.data,
            color,
            count: 0,
            metric: metric.trim() || null,
            goal,
            increment: 1,
            userId: session.user?.id || 'guest',
            type: 'PERSONAL',
            inviteCode: null,
        };
        const counter = withResetRule(
            draft,
            { ...rule, resetZone: rule.resetInterval && deviceTimeZone() },
            Date.now(),
        );

        if (reminder) {
            // The reminder saves first, so a refused reminder does not leave a counter without it.
            const reminded = await setReminder(counter.id, reminder, counter);
            if (!reminded.success) return reminded;
        }

        try {
            await persistMutation(
                (current) => {
                    if (!session.isAuthenticated && isGuestCounterLimitReached(current)) {
                        throw new MessageError(GUEST_COUNTER_LIMIT_MESSAGE);
                    }
                    return [...current, counter];
                },
                session.isAuthenticated ? () => CounterService.create(counter, scope) : undefined,
            );
            return ok();
        } catch (error: unknown) {
            if (reminder) void setReminder(counter.id, null);
            return fail(getErrorMessage(error));
        }
    }

    async function reorderCounters(ids: string[]): Promise<ActionResult> {
        try {
            await persistMutation((current) => orderCounters(current, ids));
            await writeSession(scope, () =>
                CounterService.persistOrder(
                    session.user?.id || 'guest',
                    countersRef.current.map((counter) => counter.id),
                ),
            );
            return ok();
        } catch {
            return fail('Order not saved');
        }
    }

    async function incrementCounter(counterId: string, amount: number, reset?: true): Promise<ActionResult> {
        const counter = countersRef.current.find((item) => item.id === counterId);
        if (!counter) return fail(REQUEST_FAILED_MESSAGE);

        if (!counterValueSchema.safeParse(amount).success) return fail(REQUEST_FAILED_MESSAGE);
        try {
            await persistMutation(
                (current) =>
                    current.map((item) => {
                        if (item.id !== counterId) return item;
                        const count = addCounterAmount(item.count, amount);
                        if (!counterValueSchema.safeParse(count).success) throw new MessageError('Count limit reached');
                        return { ...item, count };
                    }),
                session.isAuthenticated
                    ? () => CounterService.increment(counter, amount, scope, undefined, reset)
                    : undefined,
            );
            return ok();
        } catch (error: unknown) {
            return fail(getErrorMessage(error));
        }
    }

    async function updateCounter(counterId: string, updates: UpdateCounterRequest): Promise<ActionResult> {
        const existing = countersRef.current.find((counter) => counter.id === counterId);
        if (!existing) return fail(REQUEST_FAILED_MESSAGE);

        const title = updates.title?.trim();
        if (title !== undefined) {
            const parsedTitle = counterTitleSchema.safeParse(title);
            if (!parsedTitle.success) return fail(parsedTitle.error.issues[0].message);
        }
        if (updates.increment !== undefined && !counterIncrementSchema.safeParse(updates.increment).success) {
            return fail(REQUEST_FAILED_MESSAGE);
        }
        if (updates.metric !== undefined && !counterMetricSchema.safeParse(updates.metric).success) {
            return fail('Must be 80 characters or less');
        }
        if (updates.goal !== undefined && !counterGoalSchema.safeParse(updates.goal).success)
            return fail(REQUEST_FAILED_MESSAGE);
        const changesReset = updates.resetInterval !== undefined;
        if (!validResetSettings(updates)) return fail(REQUEST_FAILED_MESSAGE);
        const cleanUpdates = {
            ...updates,
            ...(title ? { title } : {}),
            ...(updates.metric !== undefined ? { metric: updates.metric?.trim() || null } : {}),
            // The server needs the interval and its time zone together.
            ...(changesReset ? { resetZone: updates.resetInterval && deviceTimeZone() } : {}),
        };

        try {
            await persistMutation(
                (current) =>
                    current.map((counter) => {
                        if (counter.id !== counterId) return counter;
                        const next = { ...counter, ...cleanUpdates };
                        if (!changesReset) return next;
                        // A due reset uses the old rule. Then the new rule starts, and the count stays.
                        const { count, periodStart, ...rest } = withResetRule(counter, cleanUpdates, Date.now());
                        const { resetInterval, resetZone, resetWeekday, resetMonthDay, resetMinute } = rest;
                        return {
                            ...next,
                            count,
                            resetInterval,
                            resetZone,
                            resetWeekday,
                            resetMonthDay,
                            resetMinute,
                            periodStart,
                        };
                    }),
                session.isAuthenticated
                    ? () =>
                          CounterService.update(
                              counterId,
                              // The server starts the rule at this time, also when the change syncs later.
                              changesReset ? { ...cleanUpdates, at: new Date().toISOString() } : cleanUpdates,
                              scope,
                          )
                    : undefined,
            );
            return ok();
        } catch (error: unknown) {
            return fail(getErrorMessage(error));
        }
    }

    async function deleteCounter(counter: ClientCounter): Promise<ActionResult> {
        try {
            await persistMutation(
                (current) => current.filter((item) => item.id !== counter.id),
                session.isAuthenticated ? () => CounterService.delete(counter, scope) : undefined,
            );
            return ok();
        } catch (error: unknown) {
            return fail(getErrorMessage(error));
        }
    }

    async function editHistory(counterId: string, edits: EditCounterChangesRequest): Promise<ActionResult> {
        try {
            // The taps in the queue go to the server first. Then the server corrects the count that shows here.
            await SyncManager.processQueue();
            await CounterService.editChanges(counterId, edits, scope);
            requestRefresh();
            return ok();
        } catch (error: unknown) {
            return fail(error instanceof ApiError ? error.message : REQUEST_FAILED_MESSAGE);
        }
    }

    // `draft` is a new counter that is not in the list at this time.
    async function setReminder(
        counterId: string,
        reminder: Reminder | null,
        draft?: ClientCounter,
    ): Promise<ActionResult> {
        try {
            if (reminder && !(await ReminderScheduler.allowed())) return fail(REMINDER_PERMISSION_MESSAGE);
            const saved = await savedReminders.current!;
            const { [counterId]: _old, ...others } = saved;
            const next = reminder ? { ...others, [counterId]: reminder } : others;
            const counters = draft ? [...countersRef.current, draft] : countersRef.current;
            // Only a change that adds reminders above the limit fails. After a sign-in, the saved reminders
            // can be above the limit. Then each change that removes reminders works.
            const total = reminderRequests(counters, next).length;
            if (total > REMINDER_LIMIT && total > reminderRequests(counters, saved).length) {
                return fail(REMINDER_LIMIT_MESSAGE);
            }
            await ReminderStorage.set(session.user?.id || 'guest', counterId, reminder);
            savedReminders.current = Promise.resolve(next);
            setReminders(next);
            await applyReminders(countersRef.current);
            return ok();
        } catch {
            return fail('Reminder not saved');
        }
    }

    async function shareCounter(counterId: string) {
        try {
            const response = await CounterService.share(counterId, scope);
            const inviteCode = response.data?.counter?.inviteCode;
            if (!response.success || !inviteCode) {
                return { success: false as const, message: REQUEST_FAILED_MESSAGE };
            }
            await persistMutation((current) =>
                current.map((counter) =>
                    counter.id === counterId ? { ...counter, type: 'SHARED', inviteCode } : counter,
                ),
            );
            return { success: true as const, inviteCode };
        } catch (error: unknown) {
            return {
                success: false as const,
                message: error instanceof ApiError ? error.message : REQUEST_FAILED_MESSAGE,
            };
        }
    }

    async function joinCounter(code: string): Promise<ActionResult> {
        setLoading(true);

        try {
            const response = await CounterService.join(code, scope);
            const counter = response.data?.counter;
            if (!response.success || !counter) return fail(response.message || REQUEST_FAILED_MESSAGE);
            if (!countersRef.current.some((item) => item.id === counter.id)) {
                await persistMutation((current) => [...current, counter]);
            }
            return ok();
        } catch (error: unknown) {
            return fail(getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    }

    return (
        <CounterContext.Provider
            value={{
                counters,
                onlineUserIds,
                loading,
                refreshing,
                syncError: syncError || syncStatus === 'error',
                eligibleCount: counters.filter(isGuestEligible).length,
                refreshCounters,
                createCounter,
                shareCounter,
                incrementCounter,
                updateCounter,
                deleteCounter,
                joinCounter,
                reorderCounters,
                editHistory,
                remindersSupported: ReminderScheduler.supported,
                reminders,
                setReminder,
            }}
        >
            {children}
        </CounterContext.Provider>
    );
}

export function useCounters() {
    const counters = useContext(CounterContext);
    if (!counters) throw new Error('useCounters must be used inside CounterProvider');
    return counters;
}
