// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { CounterValueDialog } from '../../../components/counters/counter-value-dialog';

import type { ClientCounter } from '@tally/core/client';
import type { ReactNode } from 'react';

const { incrementCounter } = vi.hoisted(() => ({ incrementCounter: vi.fn() }));

// Keep React state and controls real; replace the native keyboard container.
vi.mock('react-native', async () => {
    const web = await vi.importActual<typeof import('react-native')>('react-native-web');
    return {
        ...web,
        Platform: { ...web.Platform, OS: 'ios' },
        InputAccessoryView: web.View,
        AccessibilityInfo: { ...web.AccessibilityInfo, announceForAccessibilityWithOptions: () => {} },
    };
});
vi.mock('react-native-svg', () => ({ default: 'svg', Path: 'path' }));
vi.mock('../../../components/shared/dialog', () => ({
    Dialog: ({
        children,
        leadingAction,
        trailingAction,
    }: {
        children?: ReactNode;
        leadingAction?: ReactNode;
        trailingAction?: ReactNode;
    }) => createElement('div', null, leadingAction, trailingAction, children),
}));
vi.mock('../../../components/counters/counter-number', () => ({
    CounterNumber: ({ value }: { value: number }) => value,
}));
vi.mock('../../../infra/feedback/haptics', () => ({ hapticFeedback: vi.fn() }));
vi.mock('../../../contexts/counter-context', () => ({
    useCounters: () => ({ counters: [], incrementCounter, updateCounter: vi.fn() }),
}));

it('changes the count sign, clears draft errors, and saves a negative decimal change', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    incrementCounter.mockResolvedValue({ success: true });
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const onClose = vi.fn();
    const counter = {
        id: 'water',
        title: 'Water',
        count: 2,
        increment: 1,
        color: null,
        metric: null,
        userId: 'guest',
        type: 'PERSONAL',
        inviteCode: null,
    } satisfies ClientCounter;
    const input = () => container.querySelector<HTMLInputElement>('[data-testid="counter-count-value"]')!;
    const error = () => container.querySelector('[data-testid="counter-count-error"]');
    const press = async (testID: string) =>
        act(async () => container.querySelector<HTMLElement>(`[data-testid="${testID}"]`)!.click());
    async function type(value: string) {
        await act(async () => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), value);
            input().dispatchEvent(new Event('input', { bubbles: true }));
        });
    }

    try {
        await act(async () => root.render(createElement(CounterValueDialog, { counter, field: 'count', onClose })));
        await press('count-editor-edit-value');
        await type(' 12,5 ');
        await press('counter-count-toggle-sign');
        expect(input().value).toBe('-12,5');
        await press('counter-count-toggle-sign');
        expect(input().value).toBe('12,5');

        await type('');
        await press('counter-count-save');
        expect(error()).not.toBeNull();
        await press('counter-count-toggle-sign');
        expect(input().value).toBe('-');
        expect(error()).toBeNull();

        await type('-12,5');
        await press('counter-count-save');
        expect(incrementCounter).toHaveBeenCalledExactlyOnceWith('water', -14.5);
        expect(onClose).toHaveBeenCalledOnce();
    } finally {
        await act(async () => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    }
});
