import type { ReminderRequest } from '../../utils/reminders';

// Reminders use iOS notifications. Web and Android do not show them.
export const ReminderScheduler = {
    supported: false,
    enabled: async () => false,
    allowed: async () => false,
    openSettings: async () => {},
    apply: async (_requests: ReminderRequest[]) => {},
};
