import type { ClientCounter } from '@tally/core/client';

// Weekdays use the notification numbers: 1 is Sunday and 7 is Saturday.
export type Reminder = { hour: number; minute: number; weekdays: number[] };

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
        const request = { counterId: counter.id, title: counter.title, hour: reminder.hour, minute: reminder.minute };
        // A reminder on every day uses one of the 64 slots, not seven.
        if (reminder.weekdays.length === 7) {
            return [{ ...request, identifier: `${REMINDER_PREFIX}${counter.id}-daily`, weekday: null }];
        }
        return [...reminder.weekdays]
            .sort((a, b) => a - b)
            .map((weekday) => ({ ...request, identifier: `${REMINDER_PREFIX}${counter.id}-${weekday}`, weekday }));
    });
}
