// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';

import { FieldLabel } from '../../../components/shared/auth-form';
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

vi.mock('expo-router', () => ({ Link: () => null }));
vi.mock('../../../components/shared/auth-form.module.css', () => ({ unstable_styles: {} }));

beforeEach(() => announce.mockClear());
const render = (element: ReturnType<typeof createElement>) =>
    act(async () => createRoot(document.createElement('div')).render(element));

it('says the text of an alert to VoiceOver on iOS', async () => {
    await render(createElement(Text, { accessibilityRole: 'alert' }, 'That username is taken.'));

    expect(announce).toHaveBeenCalledWith('That username is taken.', { queue: true });
});

it('says an error that is a button to VoiceOver on iOS', async () => {
    await render(
        createElement(FieldLabel, { label: 'Reminder', error: 'Turn on notifications', onErrorPress: () => {} }),
    );

    expect(announce).toHaveBeenCalledWith('Turn on notifications', { queue: true });
});
