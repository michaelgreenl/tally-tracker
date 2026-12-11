// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';

import { useCounterHistory } from '../../hooks/use-counter-history';

import type { ClientCounter } from '@tally/core/client';

const changes = vi.hoisted(() => vi.fn());
vi.mock('../../services/counters/counter.service', () => ({ CounterService: { changes } }));
vi.mock('../../infra/sync/sync-queue', () => ({ SyncQueue: { get: async () => [] } }));
vi.mock('../../services/session/session-scope', () => ({ getSessionScope: () => ({ userId: 'user-1' }) }));

const counter = { id: 'counter-1', count: 2, updatedAt: '2026-11-18T09:00:00.000Z' } as ClientCounter;

// A month and the sheet of one of its days use the hook with the same month.
function mount() {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const root = createRoot(document.createElement('div'));
    function Probe({ shown }: { shown: ClientCounter }) {
        useCounterHistory(shown, { zone: 'UTC', minute: 0 }, 2026, 11, 0);
        useCounterHistory(shown, { zone: 'UTC', minute: 0 }, 2026, 11, 0);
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
        shown = useCounterHistory({ ...counter, id: 'shared-1' }, { zone: 'UTC', minute: 0 }, 2026, 11, 0);
        return null;
    }
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(Probe)));

    expect(shown!.changes.map((change) => change.username)).toEqual(['Ana', null, undefined]);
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
