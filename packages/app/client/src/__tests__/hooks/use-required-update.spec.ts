// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { useRequiredUpdate } from '../../hooks/use-required-update';

const api = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('react-native', () => ({ AppState: { addEventListener: () => ({ remove() {} }) }, Platform: { OS: 'ios' } }));
vi.mock('expo-constants', () => ({
    default: { expoConfig: { ios: { appStoreUrl: 'https://apps.apple.com/app/id1' } } },
}));
vi.mock('../../infra/http/api', () => ({ APP_VERSION: '1.2.0', default: api.fetch }));

async function requiredUpdate() {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    let result: string | null = null;
    function Probe() {
        result = useRequiredUpdate();
        return null;
    }
    const root = createRoot(document.createElement('div'));
    await act(async () => root.render(createElement(Probe)));
    root.unmount();
    return result;
}

it('requires an update when the server supports only newer versions', async () => {
    api.fetch.mockResolvedValue({ success: true, data: { minimumVersion: '1.10.0' } });
    expect(await requiredUpdate()).toBe('https://apps.apple.com/app/id1');
});

it('does not block the app when the server gives no answer', async () => {
    api.fetch.mockRejectedValue(new Error('Offline'));
    expect(await requiredUpdate()).toBeNull();
});
