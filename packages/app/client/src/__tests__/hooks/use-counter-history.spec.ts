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

it('loads a month again only when the counter changed', async () => {
    const show = mount();
    await show(counter);
    // A refresh gives a new object for each counter.
    await show({ ...counter });
    expect(changes).toHaveBeenCalledOnce();
    await show({ ...counter, count: 3 });
    expect(changes).toHaveBeenCalledTimes(2);
});
