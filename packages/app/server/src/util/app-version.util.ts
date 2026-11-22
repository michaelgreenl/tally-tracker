import { APP_VERSION_HEADER, appVersionSchema } from '@tally/core';

import type { Request } from 'express';

// The app version of a request. Null for an app that does not send one (1.1.0 and older).
export const appVersionOf = (req: Request) => appVersionSchema.safeParse(req.get(APP_VERSION_HEADER)).data ?? null;
