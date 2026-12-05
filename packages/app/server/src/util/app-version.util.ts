import { APP_VERSION_HEADER, appVersionSchema, compareVersions } from '@tally/core';

import type { Request } from 'express';

// The app version of a request. Null for an app that does not send one (1.1.0 and older).
export const appVersionOf = (req: Request) => appVersionSchema.safeParse(req.get(APP_VERSION_HEADER)).data ?? null;

// False for an app older than 1.2.0. That app does not apply resets, so it can show the count
// from before a reset.
export const knowsResets = (req: Request) => {
    const version = appVersionOf(req);
    return Boolean(version && compareVersions(version, '1.2.0') >= 0);
};
