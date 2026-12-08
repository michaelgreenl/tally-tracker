import { Request, Response, NextFunction } from 'express';

import { REQUEST_FAILED_MESSAGE } from '@tally/core';
import type { ApiResponse } from '@tally/core';

export const errorHandler = (err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);

    let status = 500;
    if (
        err instanceof Error &&
        'status' in err &&
        typeof err.status === 'number' &&
        Number.isInteger(err.status) &&
        err.status >= 400 &&
        err.status < 500
    ) {
        status = err.status;
    }

    // Error messages and stacks can contain request data or database credentials.
    // Sentry handles diagnostics before this middleware; log only safe request metadata here.
    console.error('Request failed', { method: req.method, route: req.route?.path, status });
    const response: ApiResponse<null> = { success: false, message: REQUEST_FAILED_MESSAGE };
    res.status(status).json(response);
};
