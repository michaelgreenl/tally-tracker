import { z } from 'zod';

// Each app request sends its version in this header, for example 1.2.0.
export const APP_VERSION_HEADER = 'X-App-Version';
export const appVersionSchema = z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/);

// Negative when `a` is older than `b`, zero when they are equal, and positive when `a` is newer.
export function compareVersions(a: string, b: string) {
    const [x, y] = [a, b].map((version) => version.split('.').map(Number));
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}
