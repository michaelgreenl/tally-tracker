import { Request, Response } from 'express';
import type { ApiResponse } from '@tally/core';

export const checkHealth = (req: Request, res: Response) => {
    const response: ApiResponse<object> = {
        success: true,
        data: {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
        },
    };

    res.json(response);
};

// The oldest app version that the server supports. An older app shows its update screen.
export const appInfo = (_req: Request, res: Response<ApiResponse<{ minimumVersion: string | null }>>) => {
    res.json({ success: true, data: { minimumVersion: process.env.MIN_APP_VERSION || null } });
};
