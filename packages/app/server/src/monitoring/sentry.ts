import * as Sentry from '@sentry/node';
import { sanitizeErrorEvent } from '@tally/core';

import type { ErrorRequestHandler, Request } from 'express';

const DISABLED_VALUE = 'false';

const isSentryEnabled = () => {
    return process.env.SENTRY_ENABLED !== DISABLED_VALUE && Boolean(process.env.SENTRY_DSN);
};

export const initSentry = () => {
    if (!isSentryEnabled() || Sentry.isInitialized()) return;

    Sentry.init({
        dsn: process.env.SENTRY_DSN,
        environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
        release: process.env.SENTRY_RELEASE || undefined,
        dist: process.env.SENTRY_DIST || undefined,
        sendDefaultPii: false,
        integrations: [Sentry.httpIntegration({ maxIncomingRequestBodySize: 'none' })],
        beforeBreadcrumb: () => null,
        beforeSend: sanitizeErrorEvent,
    });
};

// Sends the queued events. It waits 2 seconds at most.
export const flushSentry = () => Sentry.flush(2_000);

export const getSentryErrorHandlers = (): ErrorRequestHandler[] => {
    if (!isSentryEnabled()) return [];

    return [Sentry.expressErrorHandler() as unknown as ErrorRequestHandler];
};

export const captureServerError = (
    error: unknown,
    context: {
        req?: Request;
        source: string;
    },
) => {
    if (!isSentryEnabled() || !Sentry.isInitialized()) return;

    Sentry.withScope((scope) => {
        scope.setTag('source', context.source);

        if (context.req) {
            scope.setContext('request_summary', {
                method: context.req.method,
                path: context.req.path,
            });
        }

        Sentry.captureException(error);
    });
};
