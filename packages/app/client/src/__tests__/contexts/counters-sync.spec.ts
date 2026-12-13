// @vitest-environment jsdom
import { act, createElement, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { CounterProvider, useCounters } from '../../contexts/counter-context';
import { CounterStorage } from '../../infra/storage/counter-storage';
import { SyncManager } from '../../infra/sync/sync-manager';
import { SyncQueue } from '../../infra/sync/sync-queue';
import { changeSession, getSessionScope, writeSession } from '../../services/session/session-scope';
import { ReminderScheduler } from '../../infra/notifications/reminder-scheduler';
import { ReminderStorage } from '../../infra/storage/reminder-storage';
import { ApiError } from '../../infra/http/api';

import { periodStartAt } from '@tally/core/client';

import type { ClientCounter, HexColor } from '@tally/core/client';
import type { Root } from 'react-dom/client';

const bridge = vi.hoisted(() => ({
    ApiError: class extends Error {
        constructor(
            message: string,
            public status: number,
        ) {
            super(message);
        }
    },
    values: new Map<string, string>(),
    setItem: vi.fn(),
    fetch: vi.fn(),
    update: (_counter?: unknown) => {},
    widgetTaps: [] as { id: string; owner: string; counterId: string; amount: number }[],
    widgetAckFails: false,
    ready: true,
    userId: 'account' as string | null,
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: async (key: string) => bridge.values.get(key) ?? null,
        setItem: bridge.setItem,
        removeItem: async (key: string) => {
            bridge.values.delete(key);
        },
    },
}));
vi.mock('expo-crypto', () => ({ randomUUID: () => crypto.randomUUID() }));
vi.mock('../../infra/widgets/widget-bridge', () => ({
    widgetBridge: {
        pending: () => JSON.stringify(bridge.widgetTaps),
        acknowledge: (ids: string[]) => {
            if (bridge.widgetAckFails) throw new Error('Widget storage unavailable');
            bridge.widgetTaps = bridge.widgetTaps.filter((tap) => !ids.includes(tap.id));
        },
        publish() {},
        hide() {},
    },
}));
vi.mock('expo-network', () => ({
    getNetworkStateAsync: async () => ({ isConnected: true }),
    addNetworkStateListener: () => ({ remove() {} }),
}));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' }, AppState: { addEventListener: () => ({ remove() {} }) } }));
vi.mock('../../contexts/session-context', () => ({
    useSession: () => ({
        ready: bridge.ready,
        user: bridge.userId ? { id: bridge.userId, tier: 'BASIC' } : null,
        isAuthenticated: Boolean(bridge.userId),
    }),
}));
vi.mock('../../services/auth/auth.service', () => ({
    AuthService: { getCachedUser: async () => ({ id: 'account' }) },
}));
vi.mock('../../infra/http/api', () => ({
    default: bridge.fetch,
    ApiError: bridge.ApiError,
    getErrorMessage: () => 'Failed',
}));
vi.mock('../../infra/socket/socket', () => ({
    subscribeToPresence: () => () => {},
    subscribeToCounterUpdates: (listener: () => void) => {
        bridge.update = listener;
        return () => {};
    },
    connectSocket() {},
    disconnectSocket() {},
}));

const initial: ClientCounter = {
    id: 'water',
    userId: 'account',
    title: 'Water',
    count: 1,
    metric: null,
    increment: 1,
    color: '#000000' as HexColor,
    type: 'PERSONAL',
    inviteCode: null,
};
const other = { ...initial, id: 'other', title: 'Other counter' };
let state: ReturnType<typeof useCounters>;
let root: Root;
let remote: ClientCounter[];
function Probe() {
    const value = useCounters();
    useEffect(() => {
        state = value;
    });
    return null;
}

beforeEach(async () => {
    vi.clearAllMocks();
    changeSession('account');
    bridge.values.clear();
    bridge.widgetTaps = [];
    bridge.widgetAckFails = false;
    bridge.ready = true;
    bridge.userId = 'account';
    bridge.setItem.mockImplementation(async (key: string, value: string) => {
        bridge.values.set(key, value);
    });
    remote = structuredClone([initial, other]);
    bridge.fetch
        .mockReset()
        .mockImplementation(async () => ({ success: true, data: { counters: structuredClone(remote) } }));
    await CounterStorage.save([initial, other]);
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
});

afterEach(async () => {
    await act(async () => root.unmount());
});

it('drops the queued changes of a counter that the account no longer has', async () => {
    await act(async () => root.unmount());
    await SyncQueue.save([
        { id: 'tap', queuedByUserId: 'account', entityId: 'removed', type: 'INCREMENT', payload: { amount: 1 } },
    ]);
    bridge.fetch.mockImplementation(async (_path, options) => {
        if (options.method === 'PUT') throw new ApiError('Not found', 404);
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));

    expect(await SyncQueue.get()).toEqual([]);
});

it('shares one counter fetch between the answer and the socket echo of a tap', async () => {
    const fetches = () =>
        bridge.fetch.mock.calls.filter(([path, options]) => path === '/counters' && options.method === 'GET').length;
    const before = fetches();
    // On a phone, the tap, its answer, and its echo arrive apart.
    await act(async () => {
        await state.incrementCounter(initial.id, 1);
    });
    await act(() => SyncManager.processQueue());
    await act(async () => bridge.update(initial));
    await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
    // One fetch after the tap, and one for its answer and echo together.
    expect(fetches() - before).toBe(2);
});

it('resets a daily count at midnight while the app stays open', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], now: Date.parse('2026-11-18T23:59:59Z') });
    try {
        remote = [
            { ...initial, count: 3, resetInterval: 'DAILY', resetZone: 'UTC', periodStart: '2026-11-18T00:00:00.000Z' },
        ];
        await act(async () => bridge.update());
        expect(state.counters[0].count).toBe(3);
        await act(async () => vi.advanceTimersByTimeAsync(2_000));
        expect(state.counters[0]).toMatchObject({ count: 0, periodStart: '2026-11-19T00:00:00.000Z' });
    } finally {
        vi.useRealTimers();
    }
});

it('keeps the count when a weekly reset changes to a daily reset', async () => {
    // The week started 6 days ago, so the old weekly period is older than today.
    const tomorrow = ((new Date().getUTCDay() + 1) % 7) + 1;
    const weekly = {
        ...initial,
        count: 3,
        resetInterval: 'WEEKLY' as const,
        resetZone: 'UTC',
        resetWeekday: tomorrow,
        periodStart: new Date(
            periodStartAt({ resetInterval: 'WEEKLY', resetZone: 'UTC', resetWeekday: tomorrow }, Date.now()),
        ).toISOString(),
    };
    remote = [weekly];
    await act(async () => bridge.update());
    // The change cannot reach the server, so the count on screen is the app's own result.
    bridge.fetch.mockImplementation(async (_path: string, options: { method: string }) => {
        if (options.method === 'PUT') throw new Error('Offline');
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    await act(async () => {
        await state.updateCounter(weekly.id, { resetInterval: 'DAILY' });
    });
    expect(state.counters[0]).toMatchObject({ count: 3, resetInterval: 'DAILY' });
});

it('checks an existing invite with the server instead of rejecting it from a cached Basic quota', async () => {
    const joined = { ...initial, userId: 'owner', type: 'SHARED' as const, inviteCode: 'existing-invite' };
    remote = [joined];
    await act(async () => bridge.update());
    bridge.fetch.mockResolvedValueOnce({ success: true, data: { counter: joined } });
    await act(async () => {
        expect(await state.joinCounter(joined.inviteCode)).toEqual({ success: true });
    });
    expect(state.counters).toEqual([joined]);
});

it('keeps a pending tap through an old socket event, then fetches the acknowledged server value', async () => {
    let acknowledge!: () => void;
    bridge.fetch.mockImplementation(async (_path: string, options: { method: string }) => {
        if (options.method === 'PUT') {
            await new Promise<void>((resolve) => {
                acknowledge = resolve;
            });
            remote = [other, { ...initial, count: 3 }]; // Another device added one, too.
            return { success: true, data: { counter: remote[1] } };
        }
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    await act(async () => {
        await state.incrementCounter(initial.id, 1);
    });
    try {
        await act(async () => bridge.update(initial));
        expect(state.counters[0].count).toBe(2);
    } finally {
        await act(async () => {
            acknowledge();
            await SyncManager.processQueue();
        });
    }
    // No socket event or manual refresh after the ack: the real processor must refresh the view.
    await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
    expect(await SyncQueue.get()).toEqual([]);
    expect(state.counters).toEqual([{ ...initial, count: 3 }, other]);
    expect(await CounterStorage.getAll()).toEqual(state.counters);
});

it('ignores a pre-ack snapshot that finishes after the queue drains', async () => {
    let acknowledge!: () => void;
    let oldSnapshot!: () => void;
    bridge.fetch.mockImplementation(async (_path: string, options: { method: string }) => {
        if (options.method === 'PUT') {
            await new Promise<void>((resolve) => {
                acknowledge = resolve;
            });
            remote = [{ ...initial, count: 3 }];
            return { success: true, data: { counter: remote[0] } };
        }
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    bridge.fetch.mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                oldSnapshot = () => resolve({ success: true, data: { counters: [initial] } });
            }),
    );
    await act(async () => state.refreshCounters());
    await act(async () => {
        await state.incrementCounter(initial.id, 1);
    });
    await act(async () => {
        acknowledge();
        await SyncManager.processQueue();
    });
    await act(async () => oldSnapshot());
    // The fetch after the answer comes at the end of the 300 ms refresh window.
    await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
    expect(state.counters[0].count).toBe(3);
    expect((await CounterStorage.getAll())[0].count).toBe(3);
});

it('does not overwrite local intent while its queue write is still pending', async () => {
    let finishFetch!: () => void;
    bridge.fetch.mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                finishFetch = () => resolve({ success: true, data: { counters: [initial] } });
            }),
    );
    await act(async () => state.refreshCounters());
    let saveCommand!: () => void;
    bridge.setItem.mockImplementation(async (key: string, value: string) => {
        if (key === 'app_sync_queue')
            await new Promise<void>((resolve) => {
                saveCommand = resolve;
            });
        bridge.values.set(key, value);
    });
    let mutation!: ReturnType<typeof state.incrementCounter>;
    await act(async () => {
        mutation = state.incrementCounter(initial.id, 1);
    });
    try {
        await act(async () => finishFetch());
        expect(state.counters[0].count).toBe(2);
        expect((await CounterStorage.getAll())[0].count).toBe(2);
    } finally {
        bridge.setItem.mockImplementation(async (key: string, value: string) => {
            bridge.values.set(key, value);
        });
        await act(async () => {
            saveCommand();
            await mutation;
            await SyncManager.processQueue();
        });
    }
});

it('keeps a confirmed join when an earlier snapshot arrives late', async () => {
    const joined = { ...initial, id: 'joined', userId: 'owner', type: 'SHARED' as const };
    let finishOldFetch!: () => void;
    bridge.fetch.mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                finishOldFetch = () => resolve({ success: true, data: { counters: [initial, other] } });
            }),
    );
    await act(async () => state.refreshCounters());
    bridge.fetch.mockImplementation(async (path: string) => {
        if (path === '/counters/join') {
            remote = [initial, other, joined];
            return { success: true, data: { counter: joined } };
        }
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    await act(async () => {
        await state.joinCounter('invite');
    });
    await act(async () => finishOldFetch());
    expect(state.counters.map((counter) => counter.id)).toEqual(['water', 'other', 'joined']);
    expect(await CounterStorage.getAll()).toEqual(state.counters);
});

it.each(['edit', 'delete'] as const)(
    'recovers a rejected creation after cache loss through %s without blocking other counters',
    async (recovery) => {
        await act(async () => root.unmount());
        await CounterStorage.clear();
        remote = [];
        const bad = { ...initial, id: 'failed', title: 'x'.repeat(51), count: 0 };
        const createPayload = ({ id, title, color, count, metric, increment }: ClientCounter) => ({
            id,
            title,
            color,
            count,
            metric,
            increment,
        });
        await SyncQueue.save([
            { id: 'create', queuedByUserId: 'account', entityId: bad.id, type: 'CREATE', payload: createPayload(bad) },
            { id: 'tap', queuedByUserId: 'account', entityId: bad.id, type: 'INCREMENT', payload: { amount: 1 } },
            {
                id: 'good',
                queuedByUserId: 'account',
                entityId: other.id,
                type: 'CREATE',
                payload: createPayload(other),
            },
            {
                id: 'foreign',
                queuedByUserId: 'another-account',
                entityId: bad.id,
                type: 'UPDATE',
                payload: { title: 'Other account' },
            },
        ]);
        bridge.fetch.mockImplementation(async (path, options) => {
            if (options.method === 'POST') {
                if (options.body.title.length > 50) throw new ApiError('Name too long', 422);
                remote.push({
                    ...structuredClone(options.body),
                    userId: 'account',
                    type: 'PERSONAL',
                    inviteCode: null,
                });
            } else if (path.includes('/increment/')) {
                const counter = remote.find((item) => item.id === path.split('/').at(-1));
                if (!counter) throw new ApiError('Counter missing', 404);
                counter.count += options.body.amount;
            } else if (options.method === 'DELETE') {
                throw new ApiError('Counter missing', 404);
            }
            return { success: true, data: { counters: structuredClone(remote) } };
        });
        root = createRoot(document.createElement('div'));
        await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
        expect(remote.map((counter) => counter.id)).toEqual([other.id]);
        expect(state.counters.find((counter) => counter.id === bad.id)?.count).toBe(1);
        expect((await SyncQueue.get()).some((command) => command.entityId === bad.id && command.rejected)).toBe(true);

        await act(async () => {
            if (recovery === 'edit') await state.updateCounter(bad.id, { title: 'Water' });
            else await state.deleteCounter(bad);
            await SyncManager.processQueue();
        });
        expect(remote.find((counter) => counter.id === bad.id)).toEqual(
            recovery === 'edit' ? { ...bad, title: 'Water', count: 1 } : undefined,
        );
        expect((await SyncQueue.get()).map((command) => command.id)).toEqual(['foreign']);
    },
);

it('drains a healthy creation added while another counter is being rejected', async () => {
    let reject!: () => void;
    let heldRejection = false;
    bridge.fetch.mockImplementation(async (path, options) => {
        if (options.method === 'POST') {
            if (options.body.title === 'Rejected') {
                if (!heldRejection) {
                    heldRejection = true;
                    await new Promise<void>((resolve) => {
                        reject = resolve;
                    });
                }
                throw new ApiError('Rejected', 422);
            }
            remote.push(options.body);
        }
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    await act(async () => {
        await state.createCounter('Rejected', '#000000' as HexColor);
    });
    try {
        await act(async () => {
            await state.createCounter('Healthy', '#000000' as HexColor);
        });
    } finally {
        await act(async () => {
            reject();
            await SyncManager.processQueue();
        });
    }
    expect(remote.some((counter) => counter.title === 'Healthy')).toBe(true);
    expect((await SyncQueue.get()).map((command) => (command.payload as ClientCounter).title)).toEqual(['Rejected']);
});

it('does not add a counter when this device refuses its reminder', async () => {
    await act(async () => {
        const reminder = { times: [540], weekdays: [2] };
        expect((await state.createCounter('Meds', '#000000' as HexColor, '', {}, reminder)).success).toBe(false);
    });
    expect(await CounterStorage.getAll()).toEqual([initial, other]);
});

it('saves fewer reminder times when the saved reminders are above the iOS limit', async () => {
    // Notifications are on, as on an iPhone.
    vi.spyOn(ReminderScheduler, 'allowed').mockResolvedValueOnce(true);
    await act(async () => root.unmount());
    // Reminders of a guest and of the account can add up above the limit after a sign-in.
    const everyDay = [1, 2, 3, 4, 5, 6, 7];
    const times = Array.from({ length: 65 }, (_, minute) => minute);
    bridge.values.set(
        'app_reminders_account',
        JSON.stringify({
            [initial.id]: { times: [540], weekdays: everyDay },
            [other.id]: { times, weekdays: everyDay },
        }),
    );
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
    await act(async () => {
        expect((await state.setReminder(other.id, { times: times.slice(1), weekdays: everyDay })).success).toBe(true);
    });
});

it('does not show the reminder of one account to another account on a shared counter', async () => {
    // Notifications are on, as on an iPhone.
    vi.spyOn(ReminderScheduler, 'allowed').mockResolvedValueOnce(true);
    await act(async () => {
        expect((await state.setReminder(initial.id, { times: [540], weekdays: [2] })).success).toBe(true);
    });
    await act(async () => root.unmount());
    // Another member of the shared counter signs in on this device.
    changeSession('second');
    bridge.userId = 'second';
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));

    expect(state.reminders).toEqual({});
});

it('loads the reminders of a saved sign-in only when the session is ready', async () => {
    await act(async () => root.unmount());
    const reminder = { times: [540], weekdays: [2] };
    await ReminderStorage.set('account', initial.id, reminder);
    // On a launch with a saved sign-in, the first render has no user yet.
    bridge.ready = false;
    bridge.userId = null;
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
    bridge.ready = true;
    bridge.userId = 'account';
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));

    expect(state.reminders).toEqual({ [initial.id]: reminder });
});

it('keeps the reminder of a guest counter when the counter moves to the account', async () => {
    await act(async () => root.unmount());
    // A guest saved a reminder, then signed in. The server does not have the guest counter yet.
    const reminder = { times: [540], weekdays: [2] };
    await ReminderStorage.set('guest', initial.id, reminder);
    await CounterStorage.save([{ ...initial, userId: 'guest' }]);
    remote = [];
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));

    expect(state.reminders).toEqual({ [initial.id]: reminder });
});

it('rejects an overlong name before changing local storage or the queue', async () => {
    await act(async () => {
        expect((await state.createCounter('x'.repeat(51), '#000000' as HexColor)).success).toBe(false);
        expect((await state.updateCounter(initial.id, { title: 'x'.repeat(51) })).success).toBe(false);
    });
    expect(await CounterStorage.getAll()).toEqual([initial, other]);
    expect(await SyncQueue.get()).toEqual([]);
});

it('keeps an app tap that arrives during a widget handoff, then syncs both amounts', async () => {
    let release!: () => void;
    let saving = false;
    let held = false;
    bridge.setItem.mockImplementation(async (key: string, value: string) => {
        if (key === 'app_counters' && !held) {
            held = true;
            saving = true;
            await new Promise<void>((resolve) => {
                release = resolve;
            });
        }
        bridge.values.set(key, value);
    });
    bridge.fetch.mockImplementation(async (_path, options) => {
        if (options.method === 'PUT') remote[0].count += options.body.amount;
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    bridge.widgetTaps = [{ id: crypto.randomUUID(), owner: 'account', counterId: initial.id, amount: 0.25 }];
    await act(async () => bridge.update());
    await vi.waitFor(() => expect(saving).toBe(true));
    await act(async () => {
        const appTap = state.incrementCounter(initial.id, 1);
        release();
        await appTap;
        await SyncManager.processQueue();
    });
    expect(remote[0].count).toBe(2.25);
    expect(state.counters.find((counter) => counter.id === initial.id)?.count).toBe(2.25);
    expect(await SyncQueue.get()).toEqual([]);
});

it.each(['before', 'after'])(
    'keeps guest counters when the app stops just %s it saves them for the account',
    async (stop) => {
        await act(async () => root.unmount());
        await CounterStorage.save([
            { ...initial, userId: 'guest' },
            { ...other, userId: 'guest' },
        ]);
        remote = [];
        // The app stops at the save of the counters for the account. No later write lands.
        let stopped = false;
        bridge.setItem.mockImplementation(async (key: string, value: string) => {
            const moved = key === 'app_counters' && value.includes('"userId":"account"');
            if (stopped || (moved && stop === 'before')) {
                stopped = true;
                throw new Error('Stopped');
            }
            bridge.values.set(key, value);
            if (moved) stopped = true;
        });
        bridge.fetch.mockImplementation(async (_path, options) => {
            if (options.method === 'POST') throw new ApiError('Offline', 0);
            return { success: true, data: { counters: [] } };
        });
        root = createRoot(document.createElement('div'));
        await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
        await act(async () => root.unmount());

        // The next launch starts from the storage at the stop.
        bridge.setItem.mockImplementation(async (key: string, value: string) => {
            bridge.values.set(key, value);
        });
        bridge.fetch.mockImplementation(async (_path, options) => {
            if (options.method === 'POST') {
                // The server refuses a second counter with the same ID.
                if (remote.some((counter) => counter.id === options.body.id)) throw new ApiError('Failed', 500);
                remote.push({ ...options.body, userId: 'account', type: 'PERSONAL', inviteCode: null });
            }
            return { success: true, data: { counters: structuredClone(remote) } };
        });
        root = createRoot(document.createElement('div'));
        await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
        await act(async () => SyncManager.processQueue());

        expect(remote.map((counter) => counter.id)).toEqual([initial.id, other.id]);
        expect(await SyncQueue.get()).toEqual([]);
    },
);

it('keeps guest counters when the user adds a counter during the first load after sign-in', async () => {
    await act(async () => root.unmount());
    await CounterStorage.save([{ ...initial, userId: 'guest' }]);
    remote = [];
    bridge.fetch.mockImplementation(async (_path, options) => {
        if (options.method === 'POST') {
            remote.push({ ...options.body, userId: 'account', type: 'PERSONAL', inviteCode: null });
        }
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    // The first counter fetch after sign-in is slow, and Home shows no counters yet.
    let finishFetch!: () => void;
    bridge.fetch.mockImplementationOnce(
        () => new Promise((resolve) => (finishFetch = () => resolve({ success: true, data: { counters: [] } }))),
    );
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
    await act(async () => {
        await state.createCounter('Steps', '#000000' as HexColor);
    });
    await act(async () => finishFetch());
    // The answer to the new counter asks for one more load, which waits for the end of the refresh window.
    await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
    await act(() => SyncManager.processQueue());

    expect(remote.map((counter) => counter.title).sort()).toEqual(['Steps', 'Water']);
});

it('saves the guest reminders for the account before the CREATE commands of the guest counters', async () => {
    await act(async () => root.unmount());
    await ReminderStorage.set('guest', initial.id, { times: [540], weekdays: [2] });
    await CounterStorage.save([{ ...initial, userId: 'guest' }]);
    remote = [];
    const saves: string[] = [];
    bridge.setItem.mockImplementation(async (key: string, value: string) => {
        saves.push(key);
        bridge.values.set(key, value);
    });
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));

    // A later launch moves only counters without a command. A stop between the two writes must keep the reminders.
    const writes = saves.filter((key) => key === 'app_reminders_account' || key === 'app_sync_queue');
    expect(writes.slice(0, 2)).toEqual(['app_reminders_account', 'app_sync_queue']);
});

it('shows a guest counter in the account only after the load moves it', async () => {
    await act(async () => root.unmount());
    await CounterStorage.save([{ ...initial, userId: 'guest' }]);
    // The guest tapped the widget just before the sign-in.
    bridge.widgetTaps = [{ id: crypto.randomUUID(), owner: 'guest', counterId: initial.id, amount: 1 }];
    remote = [];
    let finishFetch!: () => void;
    bridge.fetch.mockImplementationOnce(
        () => new Promise((resolve) => (finishFetch = () => resolve({ success: true, data: { counters: [] } }))),
    );
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));

    // A tap before its CREATE would queue a change of a counter that the server does not have.
    expect(state.counters).toEqual([]);
    await act(async () => finishFetch());
});

it('shows no guest counters in a web tab that follows the sign-in of another tab', async () => {
    await act(async () => root.unmount());
    await CounterStorage.save([{ ...initial, userId: 'guest' }]);
    remote = [];
    bridge.userId = null;
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
    // Another tab signed in. This tab restores the account in the same session, and its first fetch is slow.
    bridge.fetch.mockImplementationOnce(() => new Promise(() => {}));
    bridge.userId = 'account';
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));

    // A tap before the move would queue a change of a counter that the server does not have.
    expect(state.counters).toEqual([]);
});

it('keeps widget taps when a newer refresh skips the save of the fetched counters', async () => {
    await act(async () => root.unmount());
    await CounterStorage.clear();
    bridge.widgetTaps = [{ id: crypto.randomUUID(), owner: 'account', counterId: initial.id, amount: 0.5 }];
    bridge.fetch.mockImplementation(async (_path, options) => {
        if (options.method === 'PUT') remote[0].count += options.body.amount;
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    let finishFetch!: () => void;
    bridge.fetch.mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                finishFetch = () => resolve({ success: true, data: { counters: structuredClone(remote) } });
            }),
    );
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
    // Another write holds the session lock when the fetched counters are ready to save.
    let unlock!: () => void;
    const held = writeSession(getSessionScope(), () => new Promise<void>((resolve) => (unlock = resolve)));
    await act(async () => {
        finishFetch();
        // Mocked storage answers in microtasks. After one task, the fetched counters wait for the lock.
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => bridge.update());
    await act(async () => {
        unlock();
        await held;
    });
    await vi.waitFor(() => expect(remote[0].count).toBe(1.5));
});

it('imports widget taps after fetching a counter missing from the device cache', async () => {
    await act(async () => root.unmount());
    await CounterStorage.clear();
    bridge.widgetTaps = [{ id: crypto.randomUUID(), owner: 'account', counterId: initial.id, amount: 0.5 }];
    bridge.fetch.mockImplementation(async (_path, options) => {
        if (options.method === 'PUT') remote[0].count += options.body.amount;
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(CounterProvider, null, createElement(Probe))));
    expect(remote[0].count).toBe(1.5);
    expect(state.counters.find((counter) => counter.id === initial.id)?.count).toBe(1.5);
    expect(bridge.widgetTaps).toEqual([]);
});

it('holds server retries until the native widget journal acknowledges the import', async () => {
    const tap = { id: crypto.randomUUID(), owner: 'account', counterId: initial.id, amount: 0.5 };
    bridge.widgetTaps = [tap];
    bridge.widgetAckFails = true;
    bridge.fetch.mockImplementation(async (_path, options) => {
        if (options.method === 'PUT') remote[0].count += options.body.amount;
        return { success: true, data: { counters: structuredClone(remote) } };
    });
    await act(async () => bridge.update());
    await act(async () => SyncManager.processQueue());
    expect(remote[0].count).toBe(1);
    expect((await SyncQueue.get()).map((command) => command.id)).toEqual([tap.id]);
    bridge.widgetAckFails = false;
    // The second refresh comes at the end of the 300 ms refresh window.
    await act(async () => {
        bridge.update();
        await new Promise((resolve) => setTimeout(resolve, 350));
    });
    expect(remote[0].count).toBe(1.5);
    expect(state.counters.find((counter) => counter.id === initial.id)?.count).toBe(1.5);
    expect(await SyncQueue.get()).toEqual([]);
});
