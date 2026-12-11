// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

import { Text } from '../../../components/shared/text';

const announce = vi.hoisted(() => vi.fn());

// iOS gives the alert role no announcement of its own.
vi.mock('react-native', async () => {
    const web = await vi.importActual<typeof import('react-native')>('react-native-web');
    return {
        ...web,
        Platform: { ...web.Platform, OS: 'ios' },
        AccessibilityInfo: { announceForAccessibilityWithOptions: announce },
    };
});

const root = createRoot(document.createElement('div'));
afterEach(() => act(() => root.unmount()));

it('says the text of an alert to VoiceOver on iOS', async () => {
    await act(async () => root.render(createElement(Text, { accessibilityRole: 'alert' }, 'That username is taken.')));

    expect(announce).toHaveBeenCalledWith('That username is taken.', { queue: true });
});
