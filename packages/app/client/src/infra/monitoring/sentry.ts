import * as Sentry from '@sentry/react-native';
import { sanitizeErrorEvent } from '@tally/core/client';

const DISABLED_VALUE = 'false';

const isSentryEnabled = () =>
    process.env.EXPO_PUBLIC_SENTRY_ENABLED !== DISABLED_VALUE && Boolean(process.env.EXPO_PUBLIC_SENTRY_DSN);

export const initSentry = () => {
    if (!isSentryEnabled() || Sentry.getClient()) return;

    Sentry.init({
        dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
        environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT || 'development',
        release: process.env.EXPO_PUBLIC_SENTRY_RELEASE || undefined,
        dist: process.env.EXPO_PUBLIC_SENTRY_DIST || undefined,
        sendDefaultPii: false,
        attachStacktrace: true,
        enableCaptureFailedRequests: false,
        beforeBreadcrumb: () => null,
        beforeSend: sanitizeErrorEvent,
    });
};

export const withSentry = Sentry.wrap;
