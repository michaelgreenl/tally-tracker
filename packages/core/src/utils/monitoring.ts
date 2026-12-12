// The parts of an error event that sanitizeErrorEvent changes. The Sentry event types of the app and the server fit it.
type MonitoringEvent = {
    request?: { method?: string; url?: string };
    extra?: unknown;
    breadcrumbs?: unknown;
    message?: unknown;
    logentry?: unknown;
    user?: unknown;
    exception?: { values?: { value?: string }[] };
};

const sanitizeUrl = (url: string | undefined): string | undefined => {
    if (!url) return url;

    try {
        const parsed = new URL(url, 'http://localhost');
        return `${parsed.origin}${parsed.pathname}`;
    } catch {
        return undefined;
    }
};

// The app and the server send an error event to Sentry only after this filter.
export const sanitizeErrorEvent = <T extends MonitoringEvent>(event: T): T => {
    // Error messages, bodies, extras, and breadcrumbs can contain credentials or counter content.
    event.request = event.request ? { method: event.request.method, url: sanitizeUrl(event.request.url) } : undefined;
    event.extra = undefined;
    event.breadcrumbs = undefined;
    event.message = undefined;
    event.logentry = undefined;
    event.user = undefined;
    for (const exception of event.exception?.values ?? []) exception.value = undefined;
    return event;
};
