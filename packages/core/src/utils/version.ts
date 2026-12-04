import { z } from 'zod';

// Each app request sends its version in this header, for example 1.2.0.
export const APP_VERSION_HEADER = 'X-App-Version';
export const appVersionSchema = z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/);

// Negative when `a` is older than `b`, zero when they are equal, and positive when `a` is newer.
export function compareVersions(a: string, b: string) {
    const [x, y] = [a, b].map((version) => version.split('.').map(Number));
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

// The first app version that shows counter resets. An older app shows a reset with no explanation,
// and its Reset and Set count actions can save a wrong count after a reset.
export const RESET_MIN_VERSION = '1.2.0';
export const supportsResets = (version: string | null | undefined) =>
    Boolean(version && compareVersions(version, RESET_MIN_VERSION) >= 0);

export const JOIN_NEEDS_UPDATE_MESSAGE = 'Update Tally to join this counter.';

// The code of the answer that refuses the first reset of a shared counter. The refusal is final for that edit.
export const RESET_BLOCKED = 'RESET_BLOCKED';

// Tells who must update before a shared counter can get a reset. `names` are the other members.
// With no names, the devices of the person who reads the message need the update.
export function updateNeededMessage(names: (string | null)[]) {
    const [first, second] = names.map((name) => name || 'A member');
    if (!names.length) return 'Update Tally on your other devices';
    if (names.length === 1) return `${first} needs to update Tally`;
    if (names.length === 2) return `${first} and ${second} need to update Tally`;
    return `${first} and ${names.length - 1} others need to update Tally`;
}
