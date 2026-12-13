// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';

import { markFailedSave, useCounterHistory } from '../../hooks/use-counter-history';

import type { ClientCounter } from '@tally/core/client';

const changes = vi.hoisted(() => vi.fn());
vi.mock('../../services/counters/counter.service', () => ({ CounterService: { changes } }));
vi.mock('../../infra/sync/sync-queue', () => ({ SyncQueue: { get: async () => [] } }));
vi.mock('../../services/session/session-scope', () => ({ getSessionScope: () => ({ userId: 'user-1' }) }));

const counter = { id: 'counter-1', count: 2, updatedAt: '2026-11-18T09:00:00.000Z' } as ClientCounter;

// A month and the sheet of one of its days use the hook with the same month.
function mount() {
    const root = createRoot(document.createElement('div'));
    function Probe({ shown }: { shown: ClientCounter }) {
        useCounterHistory(shown, { zone: 'UTC', minute: 0 }, 2026, 11, 0, true);
        useCounterHistory(shown, { zone: 'UTC', minute: 0 }, 2026, 11, 0, true);
        return null;
    }
    return (shown: ClientCounter) => act(async () => root.render(createElement(Probe, { shown })));
}

beforeEach(() => {
    changes.mockReset();
    changes.mockResolvedValue({ data: { changes: [], countBefore: 0 } });
});

it('uses one request for a month and the sheet of one of its days', async () => {
    await mount()(counter);
    expect(changes).toHaveBeenCalledOnce();
});

it('gives each change of a shared counter the name of its member', async () => {
    changes.mockResolvedValue({
        data: {
            changes: [
                { id: '1', amount: 1, at: '2026-11-18T09:00:00.000Z', userId: 'ana' },
                { id: '2', amount: 1, at: '2026-11-18T10:00:00.000Z', userId: 'ben' },
                { id: '3', amount: 1, at: '2026-11-18T11:00:00.000Z', userId: null },
            ],
            // A member with no username has null. A deleted account has no user ID.
            usernames: { ana: 'Ana', ben: null },
            countBefore: 0,
        },
    });
    let shown: ReturnType<typeof useCounterHistory> | undefined;
    function Probe() {
        shown = useCounterHistory({ ...counter, id: 'shared-1' }, { zone: 'UTC', minute: 0 }, 2026, 11, 0, true);
        return null;
    }
    const root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(Probe)));

    expect(shown!.changes.map((change) => change.username)).toEqual(['Ana', null, undefined]);
});

it('keeps a month locked after a failed save until a load from after the failure answers', async () => {
    const locked = { ...counter, id: 'counter-locked' };
    const shown: Record<string, ReturnType<typeof useCounterHistory>> = {};
    function Page({ name, version }: { name: string; version: number }) {
        shown[name] = useCounterHistory(locked, { zone: 'UTC', minute: 0 }, 2026, 11, version, true);
        return null;
    }
    // The page asks for the month before the save. The answer comes late, and it does not have the save.
    let answerEarly!: () => void;
    changes.mockImplementationOnce(
        () => new Promise((resolve) => (answerEarly = () => resolve({ data: { changes: [], countBefore: 0 } }))),
    );
    const first = createRoot(document.createElement('div'));
    await act(async () => first.render(createElement(Page, { name: 'first', version: 0 })));
    // The server has the save, but its answer is lost. The page then loads again.
    markFailedSave(locked.id, 2026, 11);
    changes.mockImplementation(() => new Promise(() => {}));
    await act(async () => first.render(createElement(Page, { name: 'first', version: 1 })));
    // The user goes Back and opens History again before the early answer arrives.
    const second = createRoot(document.createElement('div'));
    await act(async () => second.render(createElement(Page, { name: 'second', version: 0 })));
    await act(async () => answerEarly());

    expect(shown.second.stale).toBe(true);
});

it('keeps an answer from before a failed save out of the cached month', async () => {
    const edited = { ...counter, id: 'counter-cached' };
    const shown: Record<string, ReturnType<typeof useCounterHistory>> = {};
    function Page({ name, version }: { name: string; version: number }) {
        shown[name] = useCounterHistory(edited, { zone: 'UTC', minute: 0 }, 2026, 11, version, true);
        return null;
    }
    const answer = (id: string) => ({
        data: { changes: [{ id, amount: 1, at: '2026-11-18T09:00:00.000Z' }], countBefore: 0 },
    });
    let answerEarly!: () => void;
    changes.mockImplementationOnce(
        () => new Promise((resolve) => (answerEarly = () => resolve(answer('before-save')))),
    );
    const page = createRoot(document.createElement('div'));
    await act(async () => page.render(createElement(Page, { name: 'page', version: 0 })));
    // The server has the save, but its answer is lost. The page loads again, and that load answers first.
    markFailedSave(edited.id, 2026, 11);
    changes.mockResolvedValueOnce(answer('after-save'));
    await act(async () => page.render(createElement(Page, { name: 'page', version: 1 })));
    await act(async () => answerEarly());
    // A day sheet of this month that opens later shows the cached changes while it loads.
    changes.mockImplementation(() => new Promise(() => {}));
    const sheet = createRoot(document.createElement('div'));
    await act(async () => sheet.render(createElement(Page, { name: 'sheet', version: 1 })));

    expect(shown.sheet.changes.map((change) => change.id)).toEqual(['after-save']);
});

it('loads a month again only when the counter changed', async () => {
    const show = mount();
    await show(counter);
    // A refresh gives a new object for each counter.
    await show({ ...counter });
    expect(changes).toHaveBeenCalledOnce();
    await show({ ...counter, count: 3 });
    expect(changes).toHaveBeenCalledTimes(2);
});

it('loads a month without the current time again at most once in 30 s while the count changes', async () => {
    vi.useFakeTimers();
    try {
        const tapped = { ...counter, id: 'counter-earlier' };
        const root = createRoot(document.createElement('div'));
        function Probe({ shown }: { shown: ClientCounter }) {
            useCounterHistory(shown, { zone: 'UTC', minute: 0 }, 2026, 10, 0, false);
            return null;
        }
        const show = (shown: ClientCounter) => act(async () => root.render(createElement(Probe, { shown })));
        await show(tapped);
        await show({ ...tapped, count: 3 });
        await show({ ...tapped, count: 4 });
        expect(changes).toHaveBeenCalledOnce();

        await act(() => vi.advanceTimersByTimeAsync(30_000));
        expect(changes).toHaveBeenCalledTimes(2);
    } finally {
        vi.useRealTimers();
    }
});
