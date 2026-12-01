import type { ClientCounter } from '@tally/core/client';

// Times are minutes after midnight. Weekdays use the notification numbers: 1 is Sunday and 7 is Saturday.
export type Reminder = { times: number[]; weekdays: number[] };

export type ReminderRequest = {
    identifier: string;
    counterId: string;
    title: string;
    // null repeats every day.
    weekday: number | null;
    hour: number;
    minute: number;
};

export const REMINDER_PREFIX = 'reminder-';
export const REMINDER_PERMISSION_MESSAGE = 'Notifications are off - Settings';
export const REMINDER_LIMIT_MESSAGE = 'Too many reminders';
// iOS keeps at most 64 scheduled notifications for each app.
export const REMINDER_LIMIT = 64;

export function reminderRequests(
    counters: readonly ClientCounter[],
    reminders: Readonly<Record<string, Reminder>>,
): ReminderRequest[] {
    return counters.flatMap((counter): ReminderRequest[] => {
        const reminder = reminders[counter.id];
        if (!reminder?.weekdays.length) return [];
        // A time on every day uses one of the 64 slots, not seven.
        const days = reminder.weekdays.length === 7 ? [null] : [...reminder.weekdays].sort((a, b) => a - b);
        // Two equal times make one request.
        const times = [...new Set(reminder.times)].sort((a, b) => a - b);
        return days.flatMap((weekday) =>
            times.map((time) => ({
                identifier: `${REMINDER_PREFIX}${counter.id}-${weekday ?? 'daily'}-${time}`,
                counterId: counter.id,
                title: counter.title,
                weekday,
                hour: Math.floor(time / 60),
                minute: time % 60,
            })),
        );
    });
}
