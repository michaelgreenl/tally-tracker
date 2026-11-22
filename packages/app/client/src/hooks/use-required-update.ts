import { compareVersions } from '@tally/core/client';
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import apiFetch, { APP_VERSION } from '../infra/http/api';

import type { ApiResponse } from '@tally/core/client';

// A browser loads the newest web build on each visit, so only the App Store app can need an update.
const storeUrl = Platform.OS === 'ios' ? Constants.expoConfig?.ios?.appStoreUrl : undefined;

// The App Store page of Tally when the server no longer supports this app version. Otherwise null.
export function useRequiredUpdate() {
    const [required, setRequired] = useState(false);

    useEffect(() => {
        const version = APP_VERSION;
        if (!storeUrl || !version) return;
        const check = () =>
            void apiFetch<ApiResponse<{ minimumVersion: string | null }>>('/health/app', { requiresAuth: false })
                .then(({ data }) =>
                    setRequired(Boolean(data?.minimumVersion && compareVersions(version, data.minimumVersion) < 0)),
                )
                // Without an answer, the app continues to work. Tally also works offline.
                .catch(() => undefined);
        check();
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') check();
        });
        return () => subscription.remove();
    }, []);

    return required && storeUrl ? storeUrl : null;
}
